import { defineConfig } from 'drizzle-kit';

export default defineConfig({
    dialect: 'postgresql',
    schema: ['./src/modules/*/schema.ts', './src/auth/schema.ts'],
    out: './src/db/migrations',
});
