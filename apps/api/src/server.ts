import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { readConfig } from './config.ts';
import { connect, runMigrations } from './db/index.ts';

const config = readConfig(process.env);
const db = connect(config.DATABASE_URL);
await runMigrations(db);

const app = createApp({ db });
app.use('*', serveStatic({ root: fileURLToPath(new URL('../../web/dist', import.meta.url)) }));

serve({ fetch: app.fetch, port: config.PORT }, ({ port }) => {
    console.info(`Shop is running on http://localhost:${String(port)}`);
});
