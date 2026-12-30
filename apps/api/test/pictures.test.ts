import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { localPictureRoutes, localStorage } from '../src/pictures/local.ts';
import { s3Storage } from '../src/pictures/s3.ts';

let folder: string;

beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'shop-pictures-'));
});
afterAll(() => rm(folder, { recursive: true }));

describe('memory', () => {
    const saveInNewProcess = fileURLToPath(new URL('save-pictures.ts', import.meta.url));

    function drawPhonePicture() {
        return sharp({ create: { width: 8064, height: 6048, channels: 3, background: '#0b6b57' } }).withMetadata({
            orientation: 6,
        });
    }

    it.concurrent.each([
        ['jpeg', 200],
        ['webp', 400],
    ] as const)(
        'saves four 48 megapixel %s pictures sent together within %i MB',
        async (format, limit) => {
            const file = join(folder, `phone.${format}`);
            await drawPhonePicture().toFormat(format, { effort: 0 }).toFile(file);

            const { stdout } = await promisify(execFile)(process.execPath, [saveInNewProcess, file]);
            const { saved, megabytes } = JSON.parse(stdout) as { saved: number; megabytes: number };
            expect(saved).toBe(12);
            expect(megabytes).toBeLessThan(limit);
        },
        60_000,
    );
});

describe('local storage', () => {
    it('serves what was uploaded', async () => {
        const storage = localStorage(folder);
        await storage.upload('products/12/k7x2m9/240.webp', Buffer.from('picture'));

        expect((await storage.read('products/12/k7x2m9/240.webp')).toString()).toBe('picture');
        const response = await localPictureRoutes(folder).request(`${storage.url}/products/12/k7x2m9/240.webp`);
        expect(response.headers.get('content-type')).toBe('image/webp');
        expect(await response.text()).toBe('picture');
    });
});

describe('S3 storage', () => {
    let status = 200;
    const received: (Pick<IncomingMessage, 'method' | 'url' | 'headers'> & { body: string })[] = [];
    const server = createServer((request, response) => {
        const chunks: Buffer[] = [];
        request.on('data', (chunk: Buffer) => chunks.push(chunk));
        request.on('end', () => {
            const { method, url, headers } = request;
            received.push({ method, url, headers, body: Buffer.concat(chunks).toString() });
            response.writeHead(status).end('picture');
        });
    });

    function connectStorage() {
        return s3Storage({
            PICTURES_URL: 'https://pictures.example',
            S3_ENDPOINT: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
            S3_REGION: 'auto',
            S3_BUCKET: 'shop',
            S3_ACCESS_KEY_ID: 'id',
            S3_SECRET_ACCESS_KEY: 'secret',
        });
    }

    beforeAll(
        () =>
            new Promise<void>((resolve) => {
                server.listen(0, '127.0.0.1', resolve);
            }),
    );
    afterEach(() => {
        received.length = 0;
    });
    afterAll(() => {
        server.close();
    });

    it('sends a signed file that browsers may keep', async () => {
        status = 200;
        await connectStorage().upload('products/12/k7x2m9/240.webp', Buffer.from('picture'));

        expect(received).toHaveLength(1);
        expect(received[0]).toMatchObject({
            method: 'PUT',
            url: '/shop/products/12/k7x2m9/240.webp',
            body: 'picture',
            headers: {
                authorization: expect.stringMatching(/^AWS4-HMAC-SHA256 Credential=id\/\d{8}\/auto\/s3\//) as string,
                'content-type': 'image/webp',
                'content-length': '7',
                'cache-control': 'public, max-age=31536000, immutable',
            },
        });
    });

    it('reads a picture with a signed request', async () => {
        status = 200;
        expect((await connectStorage().read('shop/p4d8q1/240.webp')).toString()).toBe('picture');
        expect(received[0]).toMatchObject({
            method: 'GET',
            url: '/shop/shop/p4d8q1/240.webp',
            headers: { authorization: expect.stringContaining('Credential=id/') as string },
        });
    });

    it('fails when the file is refused', async () => {
        status = 403;
        await expect(connectStorage().upload('a.webp', Buffer.from('picture'))).rejects.toThrow(/403/);
        await expect(connectStorage().read('a.webp')).rejects.toThrow(/403/);
    });
});
