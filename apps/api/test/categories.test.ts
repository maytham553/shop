import { categoryLevels, maxCategoryName, pageSize } from '@shop/contracts';
import { eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '../src/db/index.ts';
import { products } from '../src/modules/catalog/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, sendJson, signInAs } from './test-app.ts';

interface Category {
    id: number;
    name: string;
    parentId: number | null;
    picture: string | null;
    products: number;
}

interface PublicList {
    products: { id: number; name: string }[];
    next: number | null;
    above: { id: number }[];
    row: { id: number }[];
}

let database: Awaited<ReturnType<typeof startDatabase>>;
let app: ReturnType<typeof createTestApp>;
let main: Awaited<ReturnType<typeof signInAs>>;
let lastId = 0;

beforeAll(async () => {
    database = await startDatabase();
    app = createTestApp(database);
    main = await signInAs(app, database.db, 'main');
    await openShop(database.db);
});
afterAll(() => database.stop());
beforeEach(() => database.db.execute(sql`truncate products, categories cascade`));

const send = (method: string, path = '', body?: unknown) => sendJson(main, method, `/api/main/categories${path}`, body);

async function add(name: string, parentId: number | null = null) {
    const response = await send('POST', '', { name, picture: null, parentId });
    expect(response.status).toBe(200);
    return ((await response.json()) as { id: number }).id;
}

const change = (id: number, name: string, parentId: number | null, after?: number | null) =>
    send('PUT', `/${String(id)}`, { name, picture: null, place: { parentId, after } });

const remove = (id: number, agreed: number) => send('DELETE', `/${String(id)}?products=${String(agreed)}`);

async function list() {
    const { categories: all } = (await (await main.request('/api/main/categories')).json()) as {
        categories: Category[];
    };
    return all;
}

async function namesIn(parentId: number | null) {
    return (await list()).filter((category) => category.parentId === parentId).map(({ name }) => name);
}

function newProduct(categoryId: number | null, name = 'Watch') {
    lastId += 1;
    return {
        id: lastId,
        currency: 'IQD',
        name,
        price: 1000,
        description: '',
        optionName: '',
        searchWords: '',
        categoryId,
        kind: 'public',
        barcode: '',
        colors: [{ name: '', picture: `products/${String(lastId)}/0123456789ab`, deleted: false }],
        values: [],
    };
}

const save = (product: object) => sendJson(main, 'POST', '/api/main/products', product);

async function addProduct(categoryId: number | null, name?: string, barcode = '') {
    expect((await save({ ...newProduct(categoryId, name), barcode })).status).toBe(204);
    return lastId;
}

async function place(id: number) {
    const [product] = await database.db.select().from(products).where(eq(products.id, id));
    return product;
}

async function sendToCategory(id: number, categoryId: number) {
    const path = `/api/main/products/${String(id)}`;
    const { product } = (await (await main.request(path)).json()) as { product: { colors: object[] } };
    const colors = product.colors.map((color) => ({ ...color, name: '' }));
    const texts = { description: '', optionName: '', searchWords: '', barcodes: [], hidePieces: false };
    return () => sendJson(main, 'PUT', path, { ...product, ...texts, colors, categoryId });
}

async function markDeleted(id: number) {
    expect((await sendJson(main, 'DELETE', `/api/main/products/${String(id)}`)).status).toBe(204);
}

async function open(query: string) {
    const response = await app.request(`/api/public/products${query}`);
    expect(response.status, query).toBe(200);
    return (await response.json()) as PublicList;
}

async function waitForLocks(count: number) {
    await vi.waitFor(async () => {
        const { rows } = await database.db.execute(
            sql`select from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
        );
        expect(rows).toHaveLength(count);
    });
}

async function whileLocked(productId: number, work: (tx: Database) => Promise<void>) {
    await database.db.transaction(async (tx) => {
        await tx.select().from(products).where(eq(products.id, productId)).for('update');
        await work(tx);
    });
}

const statuses = (responses: Response[]) => responses.map(({ status }) => status).sort((a, b) => a - b);

describe('the tree', () => {
    it('adds at the end, renames in place, orders, and moves to the end of the new place', async () => {
        const audio = await add('Audio');
        const watches = await add('Watches');
        const phones = await add('Phones');
        const cables = await add('Cables', audio);
        expect(await namesIn(null)).toEqual(['Audio', 'Watches', 'Phones']);

        expect((await change(watches, 'Clocks', null, audio)).status).toBe(204);
        expect(await namesIn(null)).toEqual(['Audio', 'Clocks', 'Phones']);
        expect((await change(phones, 'Phones', null, null)).status).toBe(204);
        expect(await namesIn(null)).toEqual(['Phones', 'Audio', 'Clocks']);
        expect((await change(phones, 'Phones', null, watches)).status).toBe(204);
        expect(await namesIn(null)).toEqual(['Audio', 'Clocks', 'Phones']);
        expect((await change(watches, 'Clocks', audio)).status).toBe(204);
        expect(await namesIn(audio)).toEqual(['Cables', 'Clocks']);
        expect((await change(cables, 'Cables', null)).status).toBe(204);
        expect(await namesIn(null)).toEqual(['Audio', 'Phones', 'Cables']);
    });

    it('keeps the place that someone else chose when only the name is saved', async () => {
        const audio = await add('Audio');
        const cables = await add('Cables');
        const wired = await add('Wired', audio);
        expect((await change(cables, 'Cables', audio, null)).status).toBe(204);
        expect((await send('PUT', `/${String(cables)}`, { name: 'Leads', picture: null })).status).toBe(204);
        expect(await list()).toMatchObject([
            { id: audio, parentId: null },
            { id: cables, name: 'Leads', parentId: audio },
            { id: wired, parentId: audio },
        ]);
    });

    it('refuses a fourth level, a place inside itself and a place that is gone', async () => {
        const top = await add('Top');
        const middle = await add('Middle', top);
        const low = await add('Low', middle);
        const other = await add('Other');
        const refused = [
            send('POST', '', { name: 'Fourth', picture: null, parentId: low }),
            change(other, 'Other', low),
            change(top, 'Top', other),
            change(top, 'Top', top),
            change(top, 'Top', low),
            change(other, 'Other', 999_999),
            change(other, 'Other', null, 999_999),
            change(other, 'Other', null, low),
            change(other, 'Other', null, other),
        ];
        for (const response of refused) await expectProblem(response, 409, 'category_changed');
        await expectProblem(change(999_999, 'Gone', null), 404, 'not_found');
        expect(await list()).toMatchObject([
            { id: top, parentId: null },
            { id: middle, parentId: top },
            { id: low, parentId: middle },
            { id: other, parentId: null },
        ]);
        expect(categoryLevels).toBe(3);
    });

    it('refuses the same name in one place, whatever its letters, and allows it in another', async () => {
        const audio = await add('Audio');
        const watches = await add('Watches');
        await add('Cables', audio);
        const same = (name: string, parentId: number | null) => send('POST', '', { name, picture: null, parentId });
        await expectProblem(same(' audio ', null), 409, 'category_exists');
        await expectProblem(same('CABLES', audio), 409, 'category_exists');
        await expectProblem(change(watches, 'AUDIO', null, null), 409, 'category_exists');
        const cables = await add('Cables');
        await expectProblem(change(cables, 'cables', audio), 409, 'category_exists');
        expect((await change(cables, 'CABLES', null)).status).toBe(204);
    });

    it.each([
        { name: ' ' },
        { name: 'x'.repeat(maxCategoryName + 1) },
        { picture: 'shop/0123456789ab' },
        { picture: 'https://other.example/a.webp' },
        { parentId: undefined },
    ])('refuses %o', async (wrong) => {
        const body = { name: 'Audio', picture: null, parentId: null, ...wrong };
        await expectProblem(send('POST', '', body), 400, 'invalid_input');
        const place = { parentId: body.parentId };
        await expectProblem(send('PUT', '/1', { ...body, place }), 400, 'invalid_input');
    });

    it('keeps an uploaded picture', async () => {
        const file = await sharp({ create: { width: 300, height: 300, channels: 3, background: '#fff' } })
            .png()
            .toBuffer();
        const response = await main.request('/api/main/categories/pictures', {
            method: 'POST',
            headers: { 'content-type': 'image/png' },
            body: new Uint8Array(file),
        });
        const { picture } = (await response.json()) as { picture: string };
        expect((await send('POST', '', { name: 'Audio', picture, parentId: null })).status).toBe(200);
        expect(await list()).toMatchObject([{ picture }]);
    });

    it('stays without a loop when two categories move into each other at the same moment', async () => {
        for (let round = 0; round < 5; round += 1) {
            const [a, b] = [await add(`A${String(round)}`), await add(`B${String(round)}`)];
            const moves = await Promise.all([change(a, `A${String(round)}`, b), change(b, `B${String(round)}`, a)]);
            expect(statuses(moves)).toEqual([204, 409]);
        }
    });

    it('stays at 3 levels when two moves together would make a fourth', async () => {
        for (let round = 0; round < 5; round += 1) {
            const [a, b, c] = [
                await add(`A${String(round)}`),
                await add(`B${String(round)}`),
                await add(`C${String(round)}`),
            ];
            await add('Inside', a);
            const moves = await Promise.all([change(a, `A${String(round)}`, b), change(b, `B${String(round)}`, c)]);
            expect(statuses(moves)).toEqual([204, 409]);
        }
    });
});

describe('deleting', () => {
    it('keeps the products, without a category, and tells open forms', async () => {
        const audio = await add('Audio');
        const live = await addProduct(audio);
        const deleted = await addProduct(audio);
        const saveOpenForm = await sendToCategory(live, audio);
        await markDeleted(deleted);
        expect(await list()).toMatchObject([{ id: audio, products: 1 }]);

        for (const wrong of [0, 2]) await expectProblem(remove(audio, wrong), 409, 'category_changed');
        expect(await place(live)).toMatchObject({ categoryId: audio, version: 1 });
        expect((await remove(audio, 1)).status).toBe(204);
        expect(await list()).toEqual([]);
        expect(await place(live)).toMatchObject({ categoryId: null, version: 2, deletedAt: null });
        expect(await place(deleted)).toMatchObject({ categoryId: null });
        await expectProblem(remove(audio, 0), 404, 'not_found');
        await expectProblem(saveOpenForm(), 409, 'product_changed');
        await expectProblem((await sendToCategory(live, 999_999))(), 409, 'category_changed');
        await expectProblem(save(newProduct(999_999)), 409, 'category_changed');
    });

    it('refuses a category with others inside it, and a missing number', async () => {
        const audio = await add('Audio');
        const cables = await add('Cables', audio);
        const product = await addProduct(audio);
        await expectProblem(remove(audio, 1), 409, 'category_changed');
        expect(await place(product)).toMatchObject({ categoryId: audio });
        for (const query of ['', '?products=', '?products=-1', '?products=x']) {
            await expectProblem(send('DELETE', `/${String(cables)}${query}`), 400, 'invalid_input');
        }
    });

    it('unlinks nothing when a deleted product is restored at that moment', async () => {
        const audio = await add('Audio');
        const live = await addProduct(audio);
        const restored = await addProduct(audio);
        await markDeleted(restored);
        let deleting: Promise<Response> | undefined;
        await whileLocked(restored, async (tx) => {
            deleting = remove(audio, 1);
            await waitForLocks(1);
            await tx.update(products).set({ deletedAt: null }).where(eq(products.id, restored));
        });
        await expectProblem(await (deleting as Promise<Response>), 409, 'category_changed');
        for (const id of [live, restored]) expect(await place(id)).toMatchObject({ categoryId: audio });
    });

    it('unlinks nothing when a product is being saved into the category', async () => {
        const audio = await add('Audio');
        const product = await addProduct(null);
        const saveIntoAudio = await sendToCategory(product, audio);
        let answers: Promise<Response[]> | undefined;
        await whileLocked(product, async () => {
            const saving = saveIntoAudio();
            await waitForLocks(1);
            answers = Promise.all([saving, remove(audio, 0)]);
            await waitForLocks(2);
        });
        const [saved, deleted] = (await answers) ?? [];
        expect(saved?.status).toBe(204);
        await expectProblem(deleted as Response, 409, 'category_changed');
        expect(await place(product)).toMatchObject({ categoryId: audio });
    });

    it('refuses a product that is saved into the category while it is deleted', async () => {
        const audio = await add('Audio');
        const linked = await addProduct(audio);
        const other = await addProduct(null);
        const saveIntoAudio = await sendToCategory(other, audio);
        let answers: Promise<Response[]> | undefined;
        await whileLocked(linked, async () => {
            const deleting = remove(audio, 1);
            await waitForLocks(1);
            answers = Promise.all([deleting, saveIntoAudio(), save(newProduct(audio))]);
            await waitForLocks(3);
        });
        const [deleted, ...saved] = (await answers) ?? [];
        expect(deleted?.status).toBe(204);
        for (const response of saved) await expectProblem(response, 409, 'category_changed');
        expect(await place(other)).toMatchObject({ categoryId: null, version: 1 });
    });
});

describe('what the customer gets', () => {
    async function addTree() {
        const audio = await add('Audio');
        const headphones = await add('Headphones', audio);
        const wireless = await add('Wireless', headphones);
        const wired = await add('Wired', headphones);
        const watches = await add('Watches');
        await add('Empty', audio);
        return { audio, headphones, wireless, wired, watches };
    }
    const ids = (rows: { id: number }[]) => rows.map(({ id }) => id);

    it('has the way down before the arrow, then what is inside, without empty categories', async () => {
        const { audio, headphones, wireless, wired, watches } = await addTree();
        expect(await open('')).toEqual({ products: [], next: null, above: [], row: [] });
        await addProduct(wireless);
        await addProduct(watches);
        const deleted = await addProduct(wired);
        const rowOf = async (category?: number) => {
            const { above, row } = await open(category === undefined ? '' : `?category=${String(category)}`);
            return [ids(above), ids(row)];
        };
        expect(await rowOf(wireless)).toEqual([
            [audio, headphones],
            [wireless, wired],
        ]);
        await markDeleted(deleted);
        expect(await rowOf()).toEqual([[], [audio, watches]]);
        expect(await rowOf(watches)).toEqual([[], [audio, watches]]);
        expect(await rowOf(audio)).toEqual([[audio], [headphones]]);
        expect(await rowOf(headphones)).toEqual([[audio, headphones], [wireless]]);
        expect(await rowOf(wireless)).toEqual([[audio, headphones], [wireless]]);
        expect((await open('')).row[0]).toEqual({ id: audio, name: 'Audio', picture: null });
        for (const missing of [wired, 999_999]) {
            for (const query of [`?category=${String(missing)}`, `?q=watch&category=${String(missing)}`]) {
                await expectProblem(app.request(`/api/public/products${query}`), 404, 'not_found');
            }
        }
    });

    it('shows the products of every level below, in the order of the whole shop, once and in full pages', async () => {
        const { audio, headphones, wireless, watches } = await addTree();
        const inside = [audio, headphones, wireless];
        const rows = Array.from({ length: pageSize * 2 + 5 }, (_, index) => [
            { id: index * 2 + 1, categoryId: inside[index % 3] },
            { id: index * 2 + 2, categoryId: index % 2 ? watches : null },
        ]).flat();
        await database.db.insert(products).values(rows.map((row) => ({ ...row, name: 'Speaker', price: 1000 })));
        const added = ids(rows.filter(({ id }) => id % 2 === 1)).toReversed();
        const category = `category=${String(audio)}`;
        for (const query of [`?${category}`, `?q=speaker&${category}`, `?q=speakor&${category}`]) {
            const pages: number[][] = [];
            let next: number | null | undefined;
            while (next !== null) {
                const page: PublicList = await open(query + (next ? `&before=${String(next)}` : ''));
                pages.push(ids(page.products));
                next = page.next;
            }
            expect(pages.map(({ length }) => length)).toEqual([pageSize, pageSize, 5]);
            expect(pages.flat()).toEqual(added);
        }
    });

    it('finds nothing, instead of a similar product, for a word the shop has elsewhere', async () => {
        const { audio, watches } = await addTree();
        const elsewhere = await addProduct(watches, 'Marker', '6290000000016');
        await addProduct(audio, 'Market');
        const found = async (typed: string, category?: number) => {
            const filter = category === undefined ? '' : `&category=${String(category)}`;
            return (await open(`?q=${typed}${filter}`)).products.map(({ name }) => name);
        };
        expect(await found('markxt', audio)).toEqual(['Market']);
        expect(await found('marker', audio)).toEqual([]);
        expect(await found('6290000000016', audio)).toEqual([]);
        expect(await found('6290000000016', watches)).toEqual(['Marker']);
        expect((await open(`?q=marker&category=${String(watches)}`)).products).toMatchObject([{ id: elsewhere }]);
    });
});
