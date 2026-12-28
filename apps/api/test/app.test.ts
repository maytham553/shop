import { problemSchema } from '@shop/contracts';
import { HTTPException } from 'hono/http-exception';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { startDatabase } from './database.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;

beforeAll(async () => {
    database = await startDatabase();
}, 60_000);
afterAll(() => database.stop());
beforeEach(() => database.db.delete(shopSettings));

describe('access', () => {
    it('closes every route that is not declared public', async () => {
        const app = createApp(database.db);
        expect(app.routes[0], 'the guard must be registered first').toMatchObject({ method: 'ALL', path: '/api/*' });

        const response = await app.request('/api/orders');
        expect(response.status).toBe(401);
        expect(problemSchema.parse(await response.json()).code).toBe('unauthenticated');
    });
});

describe('errors', () => {
    it.each([
        [new HTTPException(400), 400, 'invalid_input'],
        [new HTTPException(404), 404, 'not_found'],
        [new Error('broken'), 500, 'unexpected'],
    ])('answers %s with %i %s', async (error, status, code) => {
        vi.spyOn(console, 'error').mockReturnValue();
        const app = createApp(database.db);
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
        const response = await createApp(database.db).request('/api/public/shop');
        expect(await response.json()).toEqual({ shop: null });
    });

    it('returns the shop details without internal fields', async () => {
        const shop = { name: 'Example', language: 'ar', currency: 'IQD', whatsapp: '9647000000000' };
        await database.db.insert(shopSettings).values({ id: 1, ...shop });

        const response = await createApp(database.db).request('/api/public/shop');
        expect(await response.json()).toEqual({ shop });
    });
});
