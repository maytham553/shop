import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { Storage } from './storage.ts';

const url = '/api/public/pictures';

export function localStorage(folder: string): Storage {
    return {
        url,
        async upload(path, content) {
            const file = join(folder, path);
            await mkdir(dirname(file), { recursive: true });
            await writeFile(file, content);
        },
        read: (path) => readFile(join(folder, path)),
    };
}

export function localPictureRoutes(folder: string) {
    return new Hono().get(
        `${url}/*`,
        serveStatic({ root: folder, rewriteRequestPath: (path) => path.slice(url.length) }),
    );
}
