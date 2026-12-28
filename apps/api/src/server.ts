import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { googleClient } from './auth/index.ts';
import { readConfig } from './config.ts';
import { connect, runMigrations } from './db/index.ts';
import { configuredStorage } from './pictures/configured.ts';
import { localPictureRoutes } from './pictures/local.ts';
import { webRoutes } from './web.ts';

export const config = readConfig(process.env);
export const db = connect(config.DATABASE_URL);
await runMigrations(db);

export const app = createApp({
    db,
    storage: configuredStorage(config),
    google: googleClient(config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET, config.SITE_URL),
    siteUrl: config.SITE_URL,
    ownerEmail: config.OWNER_EMAIL,
});
if ('PICTURES_FOLDER' in config) app.route('/', localPictureRoutes(config.PICTURES_FOLDER));
app.route('/', webRoutes(fileURLToPath(new URL('../../web/dist', import.meta.url))));

serve({ fetch: app.fetch, port: config.PORT }, ({ port }) => {
    console.info(`Shop is running on http://localhost:${String(port)}`);
});
