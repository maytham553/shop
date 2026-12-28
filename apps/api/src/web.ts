import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

export function webRoutes(folder: string) {
    return new Hono()
        .use(serveStatic({ root: folder }))
        .get('/admin/:page{[^.]+}', serveStatic({ root: folder, path: 'admin/index.html' }));
}
