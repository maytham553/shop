import { readFile } from 'node:fs/promises';
import type { StoreServer } from '@shop/api/web';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';

const adminPages: Plugin = {
    name: 'admin-pages',
    configureServer(server) {
        server.middlewares.use((request, _response, next) => {
            request.url = request.url?.replace(/^\/(admin|dev)(\/[^.?]*)?(\?.*)?$/, '/$1/index.html');
            next();
        });
    },
};

function storePages(siteUrl: string, apiUrl: string): Plugin {
    async function render(server: ViteDevServer, path: string, language = '') {
        const { renderStore } = (await server.ssrLoadModule('/src/store/server.tsx')) as StoreServer;
        return renderStore(new Request(siteUrl + path, { headers: { 'accept-language': language } }), {
            siteUrl,
            callApi: (apiPath) => fetch(apiUrl + apiPath),
            readTemplate: async (name) => {
                const template = await readFile(new URL(`store/${name}.html`, import.meta.url), 'utf8');
                return server.transformIndexHtml(path, template);
            },
        });
    }

    return {
        name: 'store-pages',
        hotUpdate({ server, modules }) {
            if (this.environment.name === 'ssr' && modules.length > 0) server.ws.send({ type: 'full-reload' });
        },
        configureServer: (server) => () => {
            server.middlewares.use((request, response, next) => {
                const path = request.originalUrl ?? '/';
                if (request.url?.split('?')[0]?.includes('.')) {
                    next();
                    return;
                }
                render(server, path, request.headers['accept-language'])
                    .then(async (page) => {
                        response.writeHead(page.status, Object.fromEntries(page.headers)).end(await page.text());
                    })
                    .catch(next);
            });
        },
    };
}

export default defineConfig(({ mode, isSsrBuild = false }) => {
    const env = loadEnv(mode, '../..', '');
    const apiUrl = `http://localhost:${env.PORT ?? '3000'}`;
    return {
        appType: 'mpa',
        plugins: [react(), tailwindcss(), adminPages, storePages(env.SITE_URL ?? '', apiUrl)],
        build: {
            copyPublicDir: !isSsrBuild,
            rolldownOptions: {
                input: ['store/page.html', 'store/product.html', 'store/cart.html', 'admin/index.html'],
            },
        },
        ...(isSsrBuild && {
            ssr: { noExternal: true },
            define: { 'process.env.NODE_ENV': JSON.stringify('production') },
        }),
        server: {
            port: Number(env.WEB_PORT ?? 5173),
            strictPort: true,
            proxy: { '/api': apiUrl, '/robots.txt': apiUrl, '/sitemap.xml': apiUrl },
        },
    };
});
