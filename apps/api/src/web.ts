import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { listingAddress } from '@shop/contracts';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import type { Database } from './db/index.ts';
import { listProductIds, listShownCategories } from './modules/catalog/index.ts';

interface StoreServices {
    siteUrl: string;
    callApi: (path: string) => Response | Promise<Response>;
    readTemplate: (name: 'page' | 'product' | 'cart') => Promise<string>;
}

export type RenderStore = (request: Request, services: StoreServices) => Promise<Response>;

export interface StoreServer {
    renderStore: RenderStore;
}

interface WebServices extends Omit<StoreServices, 'readTemplate'> {
    db: Database;
    folder: string;
    loadStore: () => Promise<StoreServer>;
}

export function webRoutes({ db, siteUrl, callApi, folder, loadStore }: WebServices) {
    const files = serveStatic({
        root: folder,
        onFound: (_path, c) => {
            c.header('cache-control', 'public, max-age=31536000, immutable');
        },
    });
    const admin = serveStatic({
        root: folder,
        path: 'admin/index.html',
        onFound: (_path, c) => {
            c.header('cache-control', 'no-cache');
        },
    });
    const readTemplate = (name: string) => readFile(join(folder, 'store', `${name}.html`), 'utf8');
    return new Hono()
        .use(compress())
        .get('/assets/*', files)
        .get('/fonts/*', files)
        .get('/admin', admin)
        .get('/admin/:page{[^.]*}', admin)
        .get('/robots.txt', (c) => c.text(`User-agent: *\nDisallow: /admin\n\nSitemap: ${siteUrl}/sitemap.xml\n`))
        .get('/sitemap.xml', async (c) => {
            const paths = [
                listingAddress({}),
                ...(await listShownCategories(db)).map(({ id }) => listingAddress({ category: id })),
                ...(await listProductIds(db)).map((id) => `/products/${String(id)}`),
            ];
            const urls = paths.map((path) => `<url><loc>${siteUrl}${path}</loc></url>`).join('\n');
            return c.body(
                `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
                200,
                { 'content-type': 'application/xml' },
            );
        })
        .get('*', async (c, next) => {
            const { path } = c.req;
            if (path.startsWith('/api/') || path.startsWith('/admin/') || path.includes('.')) return next();
            const { renderStore } = await loadStore();
            return renderStore(c.req.raw, { siteUrl, callApi, readTemplate });
        });
}
