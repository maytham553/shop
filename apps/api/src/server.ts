import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { googleClient } from './auth/index.ts';
import { readConfig } from './config.ts';
import { connect, runMigrations } from './db/index.ts';
import { localPictureRoutes, localStorage } from './pictures/local.ts';
import { s3Storage } from './pictures/s3.ts';
import { webRoutes } from './web.ts';

export const config = readConfig(process.env);
export const db = connect(config.DATABASE_URL);
await runMigrations(db);

const storage = 'PICTURES_FOLDER' in config ? localStorage(config.PICTURES_FOLDER) : s3Storage(config);

export const app = createApp({
    db,
    storage,
    google: googleClient(config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET, config.SITE_URL),
    siteUrl: config.SITE_URL,
    ownerEmail: config.OWNER_EMAIL,
});
if ('PICTURES_FOLDER' in config) app.route('/', localPictureRoutes(config.PICTURES_FOLDER));
app.route('/', webRoutes(fileURLToPath(new URL('../../web/dist', import.meta.url))));

serve({ fetch: app.fetch, port: config.PORT }, ({ port }) => {
    console.info(`Shop is running on http://localhost:${String(port)}`);
});
