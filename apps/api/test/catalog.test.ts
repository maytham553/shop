import { problemSchema } from '@shop/contracts';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { mainCatalogRoutes } from '../src/modules/catalog/index.ts';
import { startDatabase } from './database.ts';
import { memoryStorage } from './storage.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;
let storage: ReturnType<typeof memoryStorage>;

beforeAll(async () => {
    database = await startDatabase();
});
afterAll(() => database.stop());
beforeEach(() => {
    storage = memoryStorage();
});

function drawPicture(width: number, height: number) {
    return sharp({ create: { width, height, channels: 3, background: '#0b6b57' } });
}

function upload(body: Buffer | string, query = '') {
    const app = createApp({ ...database, storage });
    app.route('/without-guard', mainCatalogRoutes(database.db, storage));
    return app.request(`/without-guard/pictures${query}`, {
        method: 'POST',
        body: typeof body === 'string' ? body : new Uint8Array(body),
    });
}

async function expectProblem(response: Response, status: number, code: string) {
    expect(response.status).toBe(status);
    expect(problemSchema.parse(await response.json()).code).toBe(code);
    expect(storage.files.size).toBe(0);
}

async function readVersions() {
    const versions = [...storage.files].map(async ([path, content]) => {
        const { format, width, height, orientation, exif } = await sharp(content).metadata();
        return { name: path.split('/').at(-1), format, width, height, orientation, exif };
    });
    return Promise.all(versions);
}

it('is closed without sign-in', async () => {
    const response = await createApp({ ...database, storage }).request('/api/main/products/pictures', {
        method: 'POST',
        body: new Uint8Array(await drawPicture(10, 10).png().toBuffer()),
    });
    await expectProblem(response, 401, 'unauthenticated');
});

describe('product id', () => {
    it('reserves a new id for the first picture of a product', async () => {
        const picture = await drawPicture(10, 10).png().toBuffer();
        const first = (await (await upload(picture)).json()) as { productId: number; picture: string };
        const second = (await (await upload(picture)).json()) as { productId: number; picture: string };

        expect(second.productId).toBe(first.productId + 1);
        expect(first.picture).toMatch(new RegExp(String.raw`^products/${String(first.productId)}/\w+$`));
    });

    it('puts every picture of a product in its folder, each under its own name', async () => {
        const picture = await drawPicture(10, 10).png().toBuffer();
        const first: unknown = await (await upload(picture, '?productId=12')).json();
        const second: unknown = await (await upload(picture, '?productId=12')).json();

        const expected = { productId: 12, picture: expect.stringMatching(/^products\/12\/\w+$/) as string };
        expect(first).toEqual(expected);
        expect(second).toEqual(expected);
        expect(storage.files.size).toBe(6);
    });

    it.each(['abc', '0', '-1', '1.5', ''])('refuses the product id "%s"', async (productId) => {
        const picture = await drawPicture(10, 10).png().toBuffer();
        await expectProblem(await upload(picture, `?productId=${productId}`), 400, 'invalid_input');
    });
});

describe('versions', () => {
    it('turns the picture upright, removes phone data and makes three widths', async () => {
        const picture = await drawPicture(1600, 2000)
            .withExif({ IFD0: { Model: 'Phone' }, IFD3: { GPSLatitude: '33/1 18/1 0/1' } })
            .withMetadata({ orientation: 6 })
            .jpeg()
            .toBuffer();
        expect((await upload(picture)).status).toBe(200);

        expect(await readVersions()).toEqual([
            { name: '240.webp', format: 'webp', width: 240, height: 192 },
            { name: '600.webp', format: 'webp', width: 600, height: 480 },
            { name: '1200.webp', format: 'webp', width: 1200, height: 960 },
        ]);
    });

    it('does not enlarge a small picture', async () => {
        await upload(await drawPicture(300, 200).webp().toBuffer());
        expect((await readVersions()).map(({ width }) => width)).toEqual([240, 300, 300]);
    });
});

describe('refused files', () => {
    it.each([
        ['empty', ''],
        ['text', 'this is not a picture'],
        ['SVG', '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'],
    ])('refuses a file that is %s', async (_kind, file) => {
        await expectProblem(await upload(file), 400, 'picture_unreadable');
    });

    it('refuses a picture type that is not accepted', async () => {
        await expectProblem(await upload(await drawPicture(10, 10).gif().toBuffer()), 400, 'picture_unreadable');
    });

    it('refuses a picture that was cut short', async () => {
        const picture = await drawPicture(2000, 2000).jpeg().toBuffer();
        await expectProblem(await upload(picture.subarray(0, picture.length / 2)), 400, 'picture_unreadable');
    });

    it('refuses too many bytes', async () => {
        await expectProblem(await upload(Buffer.alloc(25 * 1024 * 1024 + 1)), 413, 'picture_too_large');
    });

    it.each([
        [10_000, 6_001],
        [1, 16_384],
    ])('refuses a small file that opens into %i by %i', async (width, height) => {
        await expectProblem(await upload(await drawPicture(width, height).png().toBuffer()), 413, 'picture_too_large');
    });
});

it('returns no address when one version is not stored', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    const { upload: store } = storage;
    storage.upload = (path, content) =>
        path.endsWith('600.webp') ? Promise.reject(new Error('storage is down')) : store(path, content);

    const response = await upload(await drawPicture(10, 10).png().toBuffer());
    expect(response.status).toBe(500);
    expect(problemSchema.parse(await response.json()).code).toBe('unexpected');
});

it('accepts a picture after a refused one', async () => {
    const [refused, accepted] = await Promise.all([
        upload('this is not a picture'),
        upload(await drawPicture(10, 10).png().toBuffer()),
    ]);
    expect([refused.status, accepted.status]).toEqual([400, 200]);
});
