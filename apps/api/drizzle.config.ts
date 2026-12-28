import { defineConfig } from 'drizzle-kit';

export default defineConfig({
    dialect: 'postgresql',
    schema: ['./src/db/history.ts', './src/modules/*/schema.ts'],
    out: './src/db/migrations',
});
