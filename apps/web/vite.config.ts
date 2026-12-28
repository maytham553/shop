import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const adminPages: Plugin = {
    name: 'admin-pages',
    configureServer(server) {
        server.middlewares.use((request, _response, next) => {
            if (/^\/admin(\/[^.?]*)?(\?|$)/.test(request.url ?? '')) request.url = '/admin/index.html';
            next();
        });
    },
};

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '../..', '');
    return {
        appType: 'mpa',
        plugins: [react(), tailwindcss(), adminPages],
        build: { rolldownOptions: { input: ['index.html', 'admin/index.html'] } },
        server: {
            port: Number(env.WEB_PORT ?? 5173),
            strictPort: true,
            proxy: { '/api': `http://localhost:${env.PORT ?? '3000'}` },
        },
    };
});
