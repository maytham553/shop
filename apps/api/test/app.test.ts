import { problemSchema } from '@shop/contracts';
import { HTTPException } from 'hono/http-exception';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../src/errors.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, signInAs, siteUrl } from './test-app.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;

beforeAll(async () => {
    database = await startDatabase();
});
afterAll(() => database.stop());
beforeEach(() => database.db.delete(shopSettings));

describe('access', () => {
    function createAppWithNewRoutes() {
        const app = createTestApp(database);
        app.get('/api/new', (c) => c.text('for any user'));
        app.get('/api/main', (c) => c.text('for the main role'));
        app.post('/api/main/new/:id', (c) => c.text('for the main role'));
        return app;
    }

    function closedRoutes(app: ReturnType<typeof createTestApp>) {
        return app.routes
            .filter(({ method, path }) => method !== 'ALL' && !path.startsWith('/api/public/'))
            .map(({ method, path }) => ({ method, path: path.replaceAll(/:\w+/g, '1') }));
    }

    it('closes every route without sign-in, even one that does not exist', async () => {
        const app = createAppWithNewRoutes();
        for (const { method, path } of [...closedRoutes(app), { method: 'GET', path: '/api/missing' }]) {
            const response = await app.request(path, { method, headers: { origin: siteUrl } });
            expect(response.status, `${method} ${path}`).toBe(401);
            expect(problemSchema.parse(await response.json()).code).toBe('unauthenticated');
        }
    });

    it('hides every main route from sales, like one that does not exist', async () => {
        const app = createAppWithNewRoutes();
        const sales = await signInAs(app, database.db, 'sales');
        const main = await signInAs(app, database.db, 'main');
        const missing: unknown = await (await main.request('/api/main/missing')).json();
        const mainRoutes = closedRoutes(app).filter(({ path }) => /^\/api\/main(\/|$)/.test(path));

        expect(mainRoutes.length).toBeGreaterThan(2);
        for (const { method, path } of mainRoutes) {
            const response = await sales.request(path, { method });
            expect(response.status, `${method} ${path}`).toBe(404);
            expect(await response.json()).toEqual(missing);
            expect((await main.request(path, { method })).status, `${method} ${path}`).not.toBe(404);
        }
    });

    it('opens the other routes to sales', async () => {
        const app = createAppWithNewRoutes();
        const sales = await signInAs(app, database.db, 'sales');
        expect((await sales.request('/api/new')).status).toBe(200);
    });
});

describe('errors', () => {
    it.each([
        [new AppError('unauthenticated'), 401, 'unauthenticated'],
        [new HTTPException(400), 400, 'invalid_input'],
        [new HTTPException(404), 404, 'not_found'],
        [new Error('broken'), 500, 'unexpected'],
    ])('answers %s with %i %s', async (error, status, code) => {
        vi.spyOn(console, 'error').mockReturnValue();
        const app = createTestApp(database);
        app.get('/fails', () => {
            throw error;
        });

        const response = await app.request('/fails');
        expect(response.status).toBe(status);
        expect(problemSchema.parse(await response.json()).code).toBe(code);
    });
});

describe('shop', () => {
    it('is empty before the first setup', async () => {
        const response = await createTestApp(database).request('/api/public/shop');
        expect(await response.json()).toEqual({ shop: null, picturesUrl: 'https://pictures.example' });
    });

    it('returns the shop details without internal fields', async () => {
        const shop = { name: 'Example', language: 'ar', currency: 'IQD', whatsapp: '9647000000000' };
        await database.db.insert(shopSettings).values({ id: 1, ...shop });

        const response = await createTestApp(database).request('/api/public/shop');
        expect(await response.json()).toEqual({ shop, picturesUrl: 'https://pictures.example' });
    });
});
