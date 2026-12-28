import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { connect } from '../src/db/index.ts';
import { webRoutes } from '../src/web.ts';

let folder: string;
let routes: ReturnType<typeof webRoutes>;

beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'shop-web-'));
    await mkdir(join(folder, 'admin'));
    await writeFile(join(folder, 'admin/index.html'), 'admin page');
    await mkdir(join(folder, 'assets'));
    await writeFile(join(folder, 'assets/store-1a2b.js'), 'script');
    routes = webRoutes({
        db: connect('postgres://localhost/unused'),
        siteUrl: 'https://shop.example',
        callApi: () => new Response(null, { status: 404 }),
        folder,
        loadStore: () => Promise.resolve({ renderStore: () => Promise.resolve(new Response('store page')) }),
    });
});
afterAll(() => rm(folder, { recursive: true }));

it.each(['/admin', '/admin/', '/admin/new?c=x&i=1x1', '/admin/new?c=a.b', '/admin/orders/1042'])(
    'opens the admin at %s',
    async (path) => {
        const response = await routes.request(path);
        expect(await response.text()).toBe('admin page');
        expect(response.headers.get('cache-control')).toBe('no-cache');
    },
);

it.each(['/', '/?q=a.b', '/products/12?v=57', '/missing'])('gives %s to the store', async (path) => {
    expect(await (await routes.request(path)).text()).toBe('store page');
});

it.each(['/admin/missing.js', '/assets/missing.js', '/favicon.ico', '/api/public/missing'])(
    'does not answer %s with a page',
    async (path) => {
        expect((await routes.request(path)).status).toBe(404);
    },
);

it('keeps a file with a hash in its name forever', async () => {
    const response = await routes.request('/assets/store-1a2b.js');
    expect(await response.text()).toBe('script');
    expect(response.headers.get('cache-control')).toContain('immutable');
});
