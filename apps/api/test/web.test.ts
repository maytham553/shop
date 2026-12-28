import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { webRoutes } from '../src/web.ts';

let folder: string;

beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'shop-web-'));
    await mkdir(join(folder, 'admin'));
    await writeFile(join(folder, 'admin/index.html'), 'admin page');
});
afterAll(() => rm(folder, { recursive: true }));

it.each(['/admin/', '/admin/new?c=x&i=1x1', '/admin/new?c=a.b', '/admin/orders/1042'])('opens %s', async (path) => {
    const response = await webRoutes(folder).request(path);
    expect(await response.text()).toBe('admin page');
});

it.each(['/admin/missing.js', '/assets/missing.js', '/missing'])('does not answer %s with a page', async (path) => {
    const response = await webRoutes(folder).request(path);
    expect(response.status).toBe(404);
});
