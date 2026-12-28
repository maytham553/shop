import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const adminPages: Plugin = {
    name: 'admin-pages',
    configureServer(server) {
        server.middlewares.use((request, _response, next) => {
            if (/^\/admin(\/[^.?]*)?(\?|$)/.test(request.url ?? '')) request.url = '/admin/index.html';
            next();
        });
    },
};

export default defineConfig({
    appType: 'mpa',
    plugins: [react(), tailwindcss(), adminPages],
    build: { rolldownOptions: { input: ['index.html', 'admin/index.html'] } },
    server: { proxy: { '/api': 'http://localhost:3000' } },
});
