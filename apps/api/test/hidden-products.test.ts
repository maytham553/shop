import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { newOrderCode, pageSize } from '@shop/contracts';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { webRoutes, type StoreServer } from '../src/web.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, saved, sendJson, signInAs, siteUrl } from './test-app.ts';

interface Listed {
    id: number;
    kind: string;
    left: number;
    wholesale?: number;
    variant?: { id: number };
}

const web = new URL('../../web/', import.meta.url);
const barcode = '6290000000771';
const price = 73_219;

let database: Awaited<ReturnType<typeof startDatabase>>;
let app: ReturnType<typeof createTestApp>;
let main: Awaited<ReturnType<typeof signInAs>>;
let sales: typeof main;
let lastId = 0;

beforeAll(async () => {
    database = await startDatabase();
    await openShop(database.db);
    app = createTestApp(database);
    app.route(
        '/',
        webRoutes({
            db: database.db,
            siteUrl,
            callApi: (path) => app.request(path),
            folder: fileURLToPath(web),
            loadStore: () => import(new URL('src/store/server.tsx', web).pathname) as Promise<StoreServer>,
        }),
    );
    main = await signInAs(app, database.db, 'main');
    sales = await signInAs(app, database.db, 'sales');
});
afterAll(() => database.stop());
beforeEach(() => database.db.execute(sql`truncate products, categories, orders cascade`));

async function read<T>(path: string, user = main) {
    const response = await user.request(path);
    expect(response.status, path).toBe(200);
    return (await response.json()) as T;
}

function newProduct(change: object = {}) {
    lastId += 1;
    return {
        id: lastId,
        currency: 'IQD',
        name: 'Phone panel',
        price,
        description: '',
        optionName: '',
        searchWords: '',
        categoryId: null,
        kind: 'public',
        barcode: '',
        colors: [{ name: '', picture: `products/${String(lastId)}/0123456789ab`, deleted: false }],
        values: [],
        ...change,
    };
}

async function add(change: object = {}) {
    const product = newProduct(change);
    await saved(sendJson(main, 'POST', '/api/main/products', product));
    return product.id;
}

async function addCategory(name: string, parentId: number | null = null) {
    const response = await saved(sendJson(main, 'POST', '/api/main/categories', { name, parentId, picture: null }));
    return ((await response.json()) as { id: number }).id;
}

const openToEdit = async (id: number) =>
    (await read<{ product: { version: number; colors: object[] } }>(`/api/main/products/${String(id)}`)).product;

async function mark(id: number, kind: string | undefined) {
    const product = await openToEdit(id);
    const colors = product.colors.map((color) => ({ ...color, name: '' }));
    const texts = { description: '', optionName: '', searchWords: 'panelword' };
    const sent = { ...product, ...texts, colors, barcodes: [], hidePieces: false, kind };
    return sendJson(main, 'PUT', `/api/main/products/${String(id)}`, sent);
}

async function variantOf(id: number) {
    const { product } = await read<{ product: { variants: { id: number; quantity: number }[] } }>(
        `/api/products/${String(id)}`,
    );
    return product.variants[0] ?? { id: 0, quantity: 0 };
}

async function stockIn(id: number, quantity: number) {
    const lines = [{ variantId: (await variantOf(id)).id, quantity }];
    const body = { code: randomUUID(), price: 50_000, note: '', lines };
    await saved(sendJson(main, 'POST', `/api/main/products/${String(id)}/stock`, body));
}

async function customerFinds(query: string) {
    const { products } = await read<{ products: { id: number }[] }>(`/api/public/products${query}`);
    return products.map(({ id }) => id);
}

const staffFind = async (typed: string, user = sales) =>
    (await read<{ products: Listed[] }>(`/api/products/search?q=${encodeURIComponent(typed)}`, user)).products;

describe('a customer', () => {
    it('gets nothing of a hidden product from any public address', async () => {
        const categoryId = await addCategory('Parts');
        const id = await add({ categoryId, barcode, searchWords: 'panelword' });
        await stockIn(id, 5);
        const { id: variantId } = await variantOf(id);
        const product = `/products/${String(id)}`;
        const label = `${product}?v=${String(variantId)}`;
        const inCategory = `category=${String(categoryId)}`;
        const lists = [
            '',
            `?${inCategory}`,
            ...['panelword', barcode, siteUrl + label].flatMap((typed) => [
                `?q=${encodeURIComponent(typed)}`,
                `?q=${encodeURIComponent(typed)}&${inCategory}`,
            ]),
        ];
        const addresses = [
            ...lists.flatMap((query) => [`/${query}`, `/api/public/products${query}`]),
            product,
            label,
            `/api/public${product}`,
            `/api/public/products/variants?ids=${String(variantId)}`,
        ];
        const traces = ['Phone panel', String(price), '73,219', `products/${String(id)}/0123456789ab`];
        const open = async (address: string) => (await app.request(address)).text();
        const tracesIn = async (address: string) => {
            const text = await open(address);
            return traces.filter((trace) => text.includes(trace));
        };

        for (const address of addresses) expect(await tracesIn(address), address).not.toEqual([]);
        expect(await open('/sitemap.xml')).toContain(`${siteUrl}${product}<`);

        await saved(mark(id, 'hidden'));
        for (const address of addresses) expect(await tracesIn(address), address).toEqual([]);
        expect(await open('/sitemap.xml')).toContain(`<loc>${siteUrl}/</loc>`);
        expect(await open('/sitemap.xml')).not.toContain(product);

        const routes = app.routes.map(({ path }) => path).filter((path) => path.startsWith('/api/public/products'));
        expect(new Set(routes)).toEqual(
            new Set(['/api/public/products', '/api/public/products/variants', '/api/public/products/:id']),
        );
    });

    it('gets nothing of a service from any public address', async () => {
        await saved(sendJson(main, 'POST', '/api/main/services', { name: 'Panel fitting', currency: 'IQD' }));
        const [service] = await staffFind('fitting');
        const { variants } = await read<{ variants: { id: number }[] }>('/api/products/variants/search?q=fitting');
        const product = `/products/${String(service?.id)}`;
        const ids = `ids=${String(variants[0]?.id)}`;
        for (const query of ['', '?q=fitting']) {
            expect(await customerFinds(query)).toEqual([]);
            expect(await (await app.request(`/${query}`)).text()).not.toContain('Panel fitting');
        }
        expect(await read(`/api/public/products/variants?${ids}`)).toEqual({ variants: [] });
        await expectProblem(app.request(`/api/public${product}`), 404, 'not_found');
        expect((await app.request(product)).status).toBe(404);
        expect(await (await app.request('/sitemap.xml')).text()).not.toContain(product);
    });

    it('sees the page of a deleted product at its link', async () => {
        const hidden = `/products/${String(await add({ kind: 'hidden' }))}`;
        const deleted = `/products/${String(await add())}`;
        await saved(sendJson(main, 'DELETE', `/api/main${deleted}`));
        const pages = await Promise.all([hidden, deleted].map(async (path) => app.request(path)));
        expect(pages.map(({ status }) => status)).toEqual([404, 404]);
        const [first, second] = await Promise.all(pages.map((page) => page.text()));
        expect(first).toBe(second);
        expect(first).toContain('هذا المنتج لم يعد متوفراً');
        await expectProblem(app.request(`/api/public${hidden}`), 404, 'not_found');
    });

    it('finds the same as in a shop that never had the hidden product', async () => {
        const cable = await add({ name: 'Cable' });
        expect(await customerFinds('?q=cabel')).toEqual([cable]);
        const hidden = await add({ name: 'Cabel', kind: 'hidden' });
        expect(await customerFinds('?q=cabel')).toEqual([cable]);
        expect((await staffFind('cabel')).map(({ id }) => id)).toEqual([hidden]);
    });

    it('gets full pages, also after a product that was hidden meanwhile', async () => {
        const similar = await add({ name: 'Phone panle' });
        const ids: number[] = [];
        for (let count = 0; count < pageSize + 2; count += 1) {
            ids.unshift(await add());
            await add({ kind: 'hidden' });
        }
        const last = ids[pageSize - 1] ?? 0;
        for (const { query, end } of [
            { query: '?', end: [similar] },
            { query: '?q=panel&', end: [] },
        ]) {
            await saved(mark(last, 'public'));
            expect(await customerFinds(query)).toEqual(ids.slice(0, pageSize));
            await saved(mark(last, 'hidden'));
            expect(await customerFinds(`${query}before=${String(last)}`)).toEqual([...ids.slice(pageSize), ...end]);
        }
    });

    it('does not see a category whose products are all hidden, nor the one above it', async () => {
        const phones = await addCategory('Phones');
        const parts = await addCategory('Parts', phones);
        const id = await add({ categoryId: parts });
        const row = async () => (await read<{ row: { id: number }[] }>('/api/public/products')).row;
        const sitemap = async () => (await app.request('/sitemap.xml')).text();
        expect(await row()).toMatchObject([{ id: phones }]);
        expect(await sitemap()).toContain('?category=');

        await saved(mark(id, 'hidden'));
        expect(await row()).toEqual([]);
        expect(await sitemap()).not.toContain('?category=');
        for (const category of [phones, parts]) {
            expect((await app.request(`/?category=${String(category)}`)).status).toBe(404);
        }

        const { categories } = await read<{ categories: object[] }>('/api/main/categories');
        expect(categories).toMatchObject([
            { id: phones, products: 0 },
            { id: parts, products: 1 },
        ]);
        await expectProblem(
            sendJson(main, 'DELETE', `/api/main/categories/${String(parts)}?products=0`),
            409,
            'category_changed',
        );
        await saved(sendJson(main, 'DELETE', `/api/main/categories/${String(parts)}?products=1`));
    });

    it('loses it from the cart, and keeps the rest', async () => {
        const id = await add();
        const ids = [(await variantOf(id)).id, (await variantOf(await add())).id];
        const readCart = async () => {
            const path = `/api/public/products/variants?ids=${ids.join(',')}`;
            return (await read<{ variants: { id: number }[] }>(path)).variants.map((variant) => variant.id);
        };
        expect(await readCart()).toEqual(ids);
        await saved(mark(id, 'hidden'));
        expect(await readCart()).toEqual(ids.slice(1));
        await saved(sendJson(main, 'DELETE', `/api/main/products/${String(id)}`));
        expect(await readCart()).toEqual(ids.slice(1));
    });
});

describe('the staff', () => {
    it('find, stock, sell and count a hidden product like any other', async () => {
        const id = await add({ kind: 'hidden', barcode });
        await stockIn(id, 4);
        const { id: variantId } = await variantOf(id);
        const label = `${siteUrl}/products/${String(id)}?v=${String(variantId)}`;

        expect((await read<{ products: Listed[] }>('/api/products', sales)).products).toMatchObject([
            { id, kind: 'hidden', left: 4 },
        ]);
        expect(await staffFind('panel', main)).toMatchObject([{ id, kind: 'hidden', left: 4, wholesale: 50_000 }]);
        for (const typed of [barcode, label]) {
            expect(await staffFind(typed)).toMatchObject([{ id, variant: { id: variantId } }]);
        }
        for (const typed of ['panel', barcode, label]) {
            const path = `/api/products/variants/search?q=${encodeURIComponent(typed)}`;
            expect((await read<{ variants: object[] }>(path, sales)).variants).toMatchObject([
                { id: variantId, price, left: 4 },
            ]);
        }

        const lines = [{ variantId, quantity: 2, price }];
        const order = { code: newOrderCode(), kind: 'direct', lines, price: 2 * price };
        const response = await saved(sendJson(sales, 'POST', '/api/orders', order));
        const { id: number } = (await response.json()) as { id: number };
        const invoice = await read<{ order: { lines: object[] } }>(`/api/orders/${String(number)}`, sales);
        expect(invoice.order.lines).toMatchObject([{ name: 'Phone panel', quantity: 2, price }]);

        const profit = 2 * (price - 50_000);
        expect((await read<{ report: object }>('/api/main/reports')).report).toMatchObject({
            today: { sales: 2 * price, profit, orders: 1 },
            low: { count: 1, first: [{ id: variantId, left: 2 }] },
        });
    });

    it('open and confirm an order link that was sent before the product was hidden', async () => {
        const id = await add();
        await stockIn(id, 3);
        const { id: variantId } = await variantOf(id);
        await saved(mark(id, 'hidden'));

        const path = `/api/products/variants?ids=${String(variantId)}`;
        expect((await read<{ variants: object[] }>(path, sales)).variants).toMatchObject([
            { id: variantId, name: 'Phone panel', price, left: 3, deleted: false },
        ]);
        const contact = { phone: '07700000000', place: 'Karrada', deliveryFee: 0 };
        const lines = [{ variantId, quantity: 1, price }];
        const order = { code: newOrderCode(), kind: 'delivery', lines, price, ...contact };
        await saved(sendJson(sales, 'POST', '/api/orders', order));
        expect((await variantOf(id)).quantity).toBe(2);
    });
});

describe('hiding', () => {
    it('and showing again changes nothing else', async () => {
        const id = await add({ categoryId: await addCategory('Parts'), barcode, searchWords: 'panelword' });
        const newer = await add();
        await stockIn(id, 5);
        const readAll = async () => {
            const { version, ...details } = await openToEdit(id);
            expect(version).toBeGreaterThan(0);
            const page = await read<object>(`/api/products/${String(id)}`);
            const history = await read<object>(`/api/products/${String(id)}/history`);
            const store = await (await app.request(`/products/${String(id)}`)).text();
            return { details, page, history, store };
        };
        const before = await readAll();

        await saved(mark(id, 'hidden'));
        const hidden = await readAll();
        expect(hidden.details).toEqual({ ...before.details, kind: 'hidden' });
        expect(hidden.page).toMatchObject({ product: { kind: 'hidden', left: 5 } });
        expect(hidden.history).toEqual(before.history);

        await saved(mark(id, 'public'));
        expect(await readAll()).toEqual(before);
        expect(await customerFinds('')).toEqual([newer, id]);
    });

    it('stays after deleting and restoring', async () => {
        const id = await add({ kind: 'hidden' });
        await saved(sendJson(main, 'DELETE', `/api/main/products/${String(id)}`));
        await saved(sendJson(main, 'POST', `/api/main/products/${String(id)}/restore`));
        expect(await openToEdit(id)).toMatchObject({ kind: 'hidden' });
        expect(await customerFinds('')).toEqual([]);
    });

    it.each([undefined, '', 'service', true])('is refused as %o', async (kind) => {
        const id = await add();
        await expectProblem(sendJson(main, 'POST', '/api/main/products', newProduct({ kind })), 400, 'invalid_input');
        await expectProblem(mark(id, kind as string | undefined), 400, 'invalid_input');
        expect(await openToEdit(id)).toMatchObject({ kind: 'public', version: 1 });
    });

    it('is not how a product starts that was there before', async () => {
        await database.db.execute(sql`insert into products (id, name, price) values (900, 'Old', 1000)`);
        expect(await openToEdit(900)).toMatchObject({ kind: 'public' });
    });
});
