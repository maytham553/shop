import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['{apps,packages,scripts}/**/*.{test,spec}.{ts,tsx}'],
        globalSetup: 'apps/api/test/container.ts',
    },
});
