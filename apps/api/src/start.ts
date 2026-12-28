import { app, listen } from './server.ts';

const page = await app.request('/');
if (page.status === 500) throw new Error('The store pages do not open. Run "pnpm build", then start again.');
listen();
