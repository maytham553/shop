import { randomUUID } from 'node:crypto';
import { newOrderCode, pageSize } from '@shop/contracts';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addSampleData } from '../seed/sample-data.ts';
import type { Database } from '../src/db/index.ts';
import { lockVariants } from '../src/modules/catalog/index.ts';
import { variants } from '../src/modules/catalog/schema.ts';
import { orderCost, sell, takeBack } from '../src/modules/inventory/index.ts';
import { entries } from '../src/modules/inventory/schema.ts';
import { orders } from '../src/modules/orders/schema.ts';
import { startDatabase } from './database.ts';
import { memoryStorage } from './storage.ts';
import { createTestApp, expectProblem, ownerEmail, sendJson, signInAs } from './test-app.ts';

type User = Awaited<ReturnType<typeof signInAs>>;

interface Variant {
    id: number;
    label: string;
    quantity: number;
}

interface Option {
    id?: number;
    name: string;
    picture?: string;
    deleted: boolean;
}

interface EditedProduct {
    version: number;
    optionName: string | null;
    colors: Option[];
    values: Option[];
}

interface HistoryRow {
    id: number;
    kind: string;
    quantity?: number;
    orderNumber?: number;
    price?: number;
}

let database: Awaited<ReturnType<typeof startDatabase>>;
let main: User;
let sales: User;
let productId = 0;
let lastOrder = 0;

beforeAll(async () => {
    database = await startDatabase();
    const app = createTestApp(database);
    await addSampleData(database.db, memoryStorage(), ownerEmail);
    main = await signInAs(app, database.db, 'main');
    sales = await signInAs(app, database.db, 'sales');
    await database.db.execute(sql`select setval('product_ids', 1000)`);
    productId = 500;
});
afterAll(() => database.stop());
beforeEach(async () => {
    productId += 1;
    await startOrder();
});

async function startOrder() {
    const order = { code: newOrderCode(), kind: 'direct', state: 'paid', price: 0 } as const;
    const [added] = await database.db.insert(orders).values(order).returning();
    lastOrder = added?.id ?? 0;
}

function send(method: string, path: string, body?: unknown, user = main) {
    return sendJson(user, method, `/api/main/products${path}`, body);
}

async function expectSaved(response: Response | Promise<Response>) {
    const answer = await response;
    expect(answer.status, await answer.text()).toBe(204);
}

function option(name: string): Option {
    return { name, deleted: false };
}

function color(name: string): Option {
    return { ...option(name), picture: `products/${String(productId)}/0123456789ab` };
}

const texts = { name: 'Watch', price: 80_000, description: '', searchWords: '', categoryId: null, kind: 'public' };

async function add(colorNames = [''], valueNames: string[] = []) {
    const product = {
        ...texts,
        id: productId,
        currency: 'IQD',
        optionName: 'Size',
        barcode: '',
        colors: colorNames.map(color),
        values: valueNames.map(option),
    };
    await expectSaved(send('POST', '', product));
    return (await open()).variants;
}

async function addOne() {
    const [variant] = await add();
    if (!variant) throw new Error('The product has no variant');
    return variant.id;
}

async function open(id = productId) {
    const response = await main.request(`/api/products/${String(id)}`);
    return ((await response.json()) as { product: { variants: Variant[]; left: number; wholesale: number | null } })
        .product;
}

async function quantities() {
    return Object.fromEntries((await open()).variants.map(({ label, quantity }) => [label, quantity]));
}

async function edit(change: (product: EditedProduct) => object, hidePieces = false) {
    const response = await main.request(`/api/main/products/${String(productId)}`);
    const { product } = (await response.json()) as { product: EditedProduct };
    const colors = product.colors.map((saved) => ({ ...saved, name: saved.name || '' }));
    const { version, optionName, values } = product;
    const sent = { ...texts, version, optionName, colors, values, barcodes: [], hidePieces };
    return send('PUT', `/${String(productId)}`, { ...sent, ...change({ ...product, colors }) });
}

function mark(options: Option[], name: string, deleted: boolean) {
    return options.map((saved) => (saved.name === name ? { ...saved, deleted } : saved));
}

function sendStock(price: number, lines: [variantId: number | undefined, quantity: number][], change: object = {}) {
    const sent = lines.map(([variantId, quantity]) => ({ variantId, quantity }));
    return send('POST', `/${String(productId)}/stock`, {
        code: randomUUID(),
        price,
        note: '',
        lines: sent,
        ...change,
    });
}

async function stockIn(price: number, ...lines: [variantId: number | undefined, quantity: number][]) {
    await expectSaved(sendStock(price, lines));
    const [batch] = await history();
    if (!batch) throw new Error('The stock was not added');
    return batch.id;
}

function sendCounts(...lines: [variantId: number | undefined, recorded: number, counted: number][]) {
    return send('POST', `/${String(productId)}/counts`, {
        note: 'Broken',
        lines: lines.map(([variantId, recorded, counted]) => ({ variantId, recorded, counted })),
    });
}

function correctPrice(batchId: number, price: number) {
    return send('PUT', `/${String(productId)}/stock/${String(batchId)}`, { price });
}

async function history(before?: number, user = main) {
    const query = before === undefined ? '' : `?before=${String(before)}`;
    const response = await user.request(`/api/products/${String(productId)}/history${query}`);
    expect(response.status).toBe(200);
    return ((await response.json()) as { history: HistoryRow[] }).history;
}

async function wholeHistory() {
    const pages = [await history()];
    while (pages.at(-1)?.length === pageSize) pages.push(await history(pages.at(-1)?.at(-1)?.id));
    return pages.flat();
}

type Order = Parameters<typeof sell>[1];

function orderOf(...lines: [variantId: number, quantity: number][]): Order {
    const sent = lines.map(([variantId, quantity]) => ({ variantId, quantity }));
    return { orderNumber: lastOrder, userId: sales.id, lines: sent };
}

function withLock(work: (tx: Database, order: Order) => Promise<void>, order: Order) {
    return database.db.transaction(async (tx) => {
        await lockVariants(
            tx,
            order.lines.map(({ variantId }) => variantId),
        );
        await work(tx, order);
    });
}

const sellOne = (...lines: Parameters<typeof orderOf>) => withLock(sell, orderOf(...lines));
const returnOne = (...lines: Parameters<typeof orderOf>) => withLock(takeBack, orderOf(...lines));

async function perBatch(variantId: number) {
    const rows = await database.db.select().from(entries).where(eq(entries.variantId, variantId));
    const totals = new Map<number, number>();
    for (const { batchId, quantity } of rows) totals.set(batchId, (totals.get(batchId) ?? 0) + quantity);
    return [...totals.entries()].sort(([a], [b]) => a - b).map(([, quantity]) => quantity);
}

async function costOf(orderNumber: number) {
    const [order] = await database.db
        .select({ cost: orderCost(database.db, orders.id) })
        .from(orders)
        .where(eq(orders.id, orderNumber));
    return order?.cost;
}

it('passes the worked example', async () => {
    const watch = await addOne();
    await stockIn(10_000, [watch, 2]);
    const batchB = await stockIn(12_000, [watch, 5]);
    const paid = 45_000;

    await sellOne([watch, 3]);
    expect(await costOf(lastOrder)).toBe(32_000);
    expect(paid - ((await costOf(lastOrder)) ?? 0)).toBe(13_000);

    await expectSaved(correctPrice(batchB, 11_000));
    expect(await costOf(lastOrder)).toBe(31_000);
    expect(paid - ((await costOf(lastOrder)) ?? 0)).toBe(14_000);

    await returnOne([watch, 1]);
    expect(await perBatch(watch)).toEqual([0, 5]);

    await returnOne([watch, 2]);
    expect(await perBatch(watch)).toEqual([2, 5]);
    expect(await costOf(lastOrder)).toBe(0);
});

describe('stock-in', () => {
    it('adds to each variant and shows the latest wholesale price to the main role', async () => {
        const [black41, black45, red41] = await add(['Black', 'Red'], ['41', '45']);
        await stockIn(60_000, [black41?.id, 5], [red41?.id, 2]);
        await stockIn(63_000, [black45?.id, 1]);
        expect(await quantities()).toEqual({ 'Black · 41': 5, 'Black · 45': 1, 'Red · 41': 2, 'Red · 45': 0 });
        expect(await open()).toMatchObject({ left: 8, wholesale: 63_000 });

        const response = await main.request('/api/products');
        const { products } = (await response.json()) as { products: { id: number }[] };
        expect(products.find(({ id }) => id === productId)).toMatchObject({ left: 8, wholesale: 63_000 });
    });

    it('happens once when it is sent twice, together or later', async () => {
        const watch = await addOne();
        const code = { code: randomUUID() };
        const press = () => sendStock(1000, [[watch, 5]], code);
        const answers = await Promise.all([press(), press()]);
        expect(answers.map(({ status }) => status).sort((a, b) => a - b)).toEqual([204, 409]);
        await expectProblem(sendStock(1000, [[watch, 6]], code), 409, 'stock_exists');
        expect(await open()).toMatchObject({ left: 5 });
    });

    it('accepts a gift and does not change the version of the product', async () => {
        const watch = await addOne();
        await stockIn(0, [watch, 1]);
        expect(await open()).toMatchObject({ left: 1, wholesale: 0 });
        const response = await main.request(`/api/main/products/${String(productId)}`);
        expect(await response.json()).toMatchObject({ product: { version: 1 } });
    });

    it.each([
        ['no quantity at all', () => ({ lines: [] })],
        ['a quantity of zero', (id: number) => ({ lines: [{ variantId: id, quantity: 0 }] })],
        ['a negative quantity', (id: number) => ({ lines: [{ variantId: id, quantity: -1 }] })],
        ['a part of a piece', (id: number) => ({ lines: [{ variantId: id, quantity: 1.5 }] })],
        ['too many pieces', (id: number) => ({ lines: [{ variantId: id, quantity: 100_001 }] })],
        ['a variant of another product', () => ({ lines: [{ variantId: 1, quantity: 1 }] })],
        ['the same variant twice', (id: number) => ({ lines: [1, 2].map((n) => ({ variantId: id, quantity: n })) })],
        ['a negative price', () => ({ price: -1 })],
        ['a price that is too large', () => ({ price: 10_000_000_001 })],
        ['no code', () => ({ code: '' })],
    ])('refuses %s', async (_, wrong) => {
        const watch = await addOne();
        await expectProblem(sendStock(1000, [[watch, 1]], wrong(watch)), 400, 'invalid_input');
        expect(await history()).toEqual([]);
    });

    it('refuses a color that is deleted while the stock-in waits', async () => {
        const watch = await addOne();
        const { saving } = await database.db.transaction(async (tx) => {
            await lockVariants(tx, [watch]);
            const waiting = sendStock(1000, [[watch, 1]]);
            await new Promise((resolve) => setTimeout(resolve, 200));
            await tx.update(variants).set({ deletedAt: new Date() }).where(eq(variants.id, watch));
            return { saving: waiting };
        });
        await expectProblem(saving, 409, 'product_changed');
    });

    it('refuses a deleted color and an unknown product', async () => {
        const [, red] = await add(['Black', 'Red']);
        await expectSaved(edit(({ colors }) => ({ colors: mark(colors, 'Red', true) })));
        await expectProblem(sendStock(1000, [[red?.id, 1]]), 409, 'product_changed');
        productId = 9999;
        await expectProblem(sendStock(1000, [[red?.id, 1]]), 404, 'not_found');
        productId = 600;
    });
});

describe('selling and returning', () => {
    it('refuses a sale above what is left, with no trace', async () => {
        const [black, red] = await add(['Black', 'Red']);
        await stockIn(1000, [black?.id, 2], [red?.id, 1]);
        const lines: [number, number][] = [
            [black?.id ?? 0, 1],
            [red?.id ?? 0, 2],
        ];
        await expect(sellOne(...lines)).rejects.toThrow('not_enough_stock');
        expect(await quantities()).toEqual({ Black: 2, Red: 1 });
        expect(await history()).toHaveLength(1);
    });

    it('returns to the last batch taken from, and never more than the order holds', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 2]);
        await stockIn(2000, [watch, 2]);
        await stockIn(3000, [watch, 2]);
        await sellOne([watch, 5]);
        await returnOne([watch, 2]);
        expect(await perBatch(watch)).toEqual([0, 1, 2]);
        await expect(returnOne([watch, 4])).rejects.toThrow('not_enough_stock');
        await returnOne([watch, 3]);
        expect(await perBatch(watch)).toEqual([2, 2, 2]);
        await expect(returnOne([watch, 1])).rejects.toThrow('not_enough_stock');
    });

    it('returns to its own batches after another order emptied them', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 1]);
        await stockIn(2000, [watch, 2]);
        await sellOne([watch, 2]);
        const first = lastOrder;
        await startOrder();
        await sellOne([watch, 1]);
        const second = lastOrder;
        lastOrder = first;
        await returnOne([watch, 1]);
        expect([await costOf(first), await costOf(second)]).toEqual([1000, 2000]);
        expect(await perBatch(watch)).toEqual([0, 1]);
        lastOrder = second;
    });

    it('writes nothing for an order change without lines', async () => {
        await sellOne();
        await returnOne();
        expect(await database.db.$count(entries, eq(entries.orderNumber, lastOrder))).toBe(0);
        expect(await costOf(lastOrder)).toBe(0);
    });
});

describe('at the same moment', () => {
    it('sells the last piece once', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 1]);
        const results = await Promise.allSettled(Array.from({ length: 8 }, () => sellOne([watch, 1])));
        expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
        expect(await open()).toMatchObject({ left: 0 });
    });

    it('sells several variants in a different order without a deadlock', async () => {
        const [black, red] = (await add(['Black', 'Red'])).map(({ id }) => id);
        await stockIn(1000, [black, 20], [red, 20]);
        const sale = (index: number) =>
            index % 2 ? sellOne([black ?? 0, 1], [red ?? 0, 1]) : sellOne([red ?? 0, 1], [black ?? 0, 1]);
        await Promise.all(Array.from({ length: 20 }, (_, index) => sale(index)));
        expect(await quantities()).toEqual({ Black: 0, Red: 0 });
    });

    it('keeps every piece when sales, stock-ins, corrections and edits run together', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 10]);
        const work = Array.from({ length: 5 }, async (_, index) => {
            const [counted, , , edited] = await Promise.all([
                sendCounts([watch, 10, 7]),
                sellOne([watch, 1]),
                expectSaved(sendStock(2000, [[watch, 2]])),
                edit(() => ({ price: 1000 + index })),
            ]);
            expect([204, 409]).toContain(edited.status);
            return counted.status === 204 ? -3 : 0;
        });
        const corrected = (await Promise.all(work)).reduce<number>((total, change) => total + change, 0);
        expect(await open()).toMatchObject({ left: 10 + 5 * (2 - 1) + corrected });
        for (const quantity of await perBatch(watch)) expect(quantity).toBeGreaterThanOrEqual(0);
    });
});

describe('correcting a count', () => {
    it('takes a decrease from the oldest batch and adds an increase to the latest', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 2]);
        await stockIn(2000, [watch, 5]);
        await expectSaved(sendCounts([watch, 7, 4]));
        expect(await perBatch(watch)).toEqual([0, 4]);
        await expectSaved(sendCounts([watch, 4, 6]));
        expect(await perBatch(watch)).toEqual([0, 6]);
        expect(await history()).toMatchObject([
            { kind: 'fix', quantity: 2, note: 'Broken' },
            { kind: 'fix', quantity: -3 },
            { kind: 'in' },
            { kind: 'in' },
        ]);
    });

    it('uses the latest batch of the product for a variant that never had one', async () => {
        const [black, red] = await add(['Black', 'Red']);
        await expectProblem(sendCounts([black?.id, 0, 1]), 409, 'stock_in_needed');
        await stockIn(1000, [red?.id, 2]);
        await expectSaved(sendCounts([black?.id, 0, 1]));
        expect(await quantities()).toEqual({ Black: 1, Red: 2 });
    });

    it('prefers the latest batch of the variant over a later one of the product', async () => {
        const [black, red] = await add(['Black', 'Red']);
        await stockIn(1000, [black?.id, 1]);
        await stockIn(2000, [red?.id, 1]);
        await expectSaved(sendCounts([black?.id, 1, 3]));
        expect(await perBatch(black?.id ?? 0)).toEqual([3]);
    });

    it('is refused whole when a sale changed one of the numbers', async () => {
        const [black, red] = await add(['Black', 'Red']);
        await stockIn(1000, [black?.id, 5], [red?.id, 5]);
        await sellOne([red?.id ?? 0, 1]);
        await expectProblem(sendCounts([black?.id, 5, 3], [red?.id, 5, 4]), 409, 'count_changed');
        expect(await quantities()).toEqual({ Black: 5, Red: 4 });
    });

    it('writes nothing for an unchanged count', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 5]);
        await expectSaved(sendCounts([watch, 5, 5]));
        await expectSaved(sendCounts());
        expect(await history()).toHaveLength(1);
    });

    it('refuses a negative count', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 5]);
        await expectProblem(sendCounts([watch, 5, -1]), 400, 'invalid_input');
    });
});

describe('correcting a wholesale price', () => {
    it('keeps every old price, also when two people correct together', async () => {
        const watch = await addOne();
        const batch = await stockIn(16_000, [watch, 5]);
        await expectSaved(correctPrice(batch, 61_000));
        await expectSaved(correctPrice(batch, 61_000));
        await Promise.all([62_000, 63_000].map((price) => expectSaved(correctPrice(batch, price))));

        const rows = (await history()).filter(({ kind }) => kind === 'wholesale') as unknown as {
            oldPrice: number;
            newPrice: number;
        }[];
        expect(rows).toHaveLength(3);
        const [third, second, first] = rows;
        expect(first).toMatchObject({ oldPrice: 16_000, newPrice: 61_000, by: 'سارة' });
        expect(second?.oldPrice).toBe(61_000);
        expect(third?.oldPrice).toBe(second?.newPrice);
        expect(await open()).toMatchObject({ wholesale: third?.newPrice });
    });

    it('changes the cost of that batch alone', async () => {
        const watch = await addOne();
        const first = await stockIn(1000, [watch, 1]);
        await stockIn(2000, [watch, 1]);
        await sellOne([watch, 2]);
        await expectSaved(correctPrice(first, 1500));
        expect(await costOf(lastOrder)).toBe(3500);
        expect(await open()).toMatchObject({ wholesale: 2000 });
    });

    it('refuses the batch of another product', async () => {
        const batch = await stockIn(1000, [await addOne(), 1]);
        productId += 1;
        await add();
        await expectProblem(correctPrice(batch, 5), 404, 'not_found');
        await expectProblem(send('GET', `/${String(productId)}/stock/${String(batch)}`), 404, 'not_found');
    });
});

describe('hidden pieces', () => {
    it('stay with a simple product that gets its first color and value', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 5]);
        await expectSaved(edit(({ colors }) => ({ colors: colors.map((c) => ({ ...c, name: 'Black' })) })));
        await expectSaved(edit(() => ({ values: [option('41')] })));
        expect(await quantities()).toEqual({ 'Black · 41': 5 });
    });

    it('leave the count after a warning, and come back with their color', async () => {
        const [black, red] = await add(['Black', 'Red']);
        await stockIn(1000, [black?.id, 5], [red?.id, 2]);
        const deleteRed = ({ colors }: EditedProduct) => ({ colors: mark(colors, 'Red', true) });
        await expectProblem(edit(deleteRed), 409, 'pieces_hidden');
        expect(await open()).toMatchObject({ left: 7 });

        await expectSaved(edit(deleteRed, true));
        expect(await open()).toMatchObject({ left: 5 });
        await expectSaved(edit(({ colors }) => ({ colors: mark(colors, 'Red', false) })));
        expect(await quantities()).toEqual({ Black: 5, Red: 2 });
    });

    it('are named again when the last value returns over pieces without a value', async () => {
        const [sized] = await add([''], ['41']);
        await stockIn(1000, [sized?.id, 5]);
        const deleteValue = ({ values }: EditedProduct) => ({ values: mark(values, '41', true) });
        await expectProblem(edit(deleteValue), 409, 'pieces_hidden');
        await expectSaved(edit(deleteValue, true));
        const plain = (await open()).variants[0];
        await stockIn(1000, [plain?.id, 3]);

        const restoreValue = ({ values }: EditedProduct) => ({ values: mark(values, '41', false) });
        await expectProblem(edit(restoreValue), 409, 'pieces_hidden');
        await expectSaved(edit(restoreValue, true));
        expect(await quantities()).toEqual({ '41': 5 });
    });

    it('do not move to a value added while an older one returns', async () => {
        await add([''], ['41']);
        await expectSaved(edit(({ values }) => ({ values: mark(values, '41', true) })));
        const [plain] = (await open()).variants;
        await stockIn(5000, [plain?.id, 3]);
        const change = ({ values }: EditedProduct) => ({ values: [...mark(values, '41', false), option('42')] });
        await expectProblem(edit(change), 409, 'pieces_hidden');
        await expectSaved(edit(change, true));
        expect(await quantities()).toEqual({ 41: 0, 42: 0 });
    });

    it('need no warning when the deleted color has none', async () => {
        const [black] = await add(['Black', 'Red']);
        await stockIn(1000, [black?.id, 5]);
        await expectSaved(edit(({ colors }) => ({ colors: mark(colors, 'Red', true) })));
    });

    it('stay on the page of a deleted product', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 5]);
        await expectSaved(send('DELETE', `/${String(productId)}`));
        expect(await open()).toMatchObject({ left: 5 });
        await expectSaved(send('POST', `/${String(productId)}/restore`));
        expect(await open()).toMatchObject({ left: 5 });
    });
});

describe('history', () => {
    it('shows every kind, newest first, with one row for each stock-in and sale', async () => {
        const [black, red] = await add(['Black', 'Red']);
        await stockIn(1000, [black?.id, 1], [red?.id, 2]);
        const second = await stockIn(2000, [black?.id, 4]);
        await sellOne([black?.id ?? 0, 3]);
        await returnOne([black?.id ?? 0, 1]);
        await expectSaved(correctPrice(second, 2500));
        await expectSaved(edit(() => ({ price: 90_000 })));

        const sold = { orderNumber: lastOrder, label: 'Black', by: 'علي' };
        const both = [
            { label: 'Black', quantity: 1 },
            { label: 'Red', quantity: 2 },
        ];
        expect(await history()).toMatchObject([
            { kind: 'price', oldPrice: 80_000, newPrice: 90_000 },
            { kind: 'wholesale', oldPrice: 2000, newPrice: 2500 },
            { kind: 'return', quantity: 1, ...sold },
            { kind: 'sale', quantity: -3, ...sold },
            { kind: 'in', quantity: 4, price: 2500 },
            { kind: 'in', quantity: 3, price: 1000, lines: both, by: 'سارة' },
        ]);
    });

    it('keeps a sale from two batches whole at the end of a page', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 1]);
        await stockIn(2000, [watch, 1]);
        await sellOne([watch, 2]);
        for (let index = 0; index < pageSize - 1; index += 1) await stockIn(3000, [watch, 1]);

        const first = await history();
        expect(first).toHaveLength(pageSize);
        expect(first.at(-1)).toMatchObject({ kind: 'sale', quantity: -2 });
        expect(await history(first.at(-1)?.id)).toMatchObject([{ kind: 'in' }, { kind: 'in' }]);
    });

    it('keeps two changes to one order apart', async () => {
        const watch = await addOne();
        await stockIn(1000, [watch, 5]);
        await sellOne([watch, 1]);
        await sellOne([watch, 2]);
        expect((await history()).map(({ quantity }) => quantity)).toEqual([-2, -1, 5]);
    });

    it('reaches an old stock-in page by page while rows are added, and corrects its price', async () => {
        const watch = await addOne();
        const oldest = await stockIn(1000, [watch, 500]);
        for (let index = 0; index < 30; index += 1) {
            await stockIn(2000 + index, [watch, 1]);
            await sellOne([watch, 1]);
        }
        const first = await history();
        await sellOne([watch, 1]);
        const second = await history(first.at(-1)?.id);
        const third = await history(second.at(-1)?.id);
        const ids = [...first, ...second, ...third].map(({ id }) => id);
        expect(ids).toEqual((await wholeHistory()).slice(1).map(({ id }) => id));
        expect(new Set(ids).size).toBe(61);
        expect(ids.at(-1)).toBe(oldest);
        await expectSaved(correctPrice(oldest, 1500));
    });
});

describe('sales', () => {
    it('never receives a wholesale price', async () => {
        const watch = await addOne();
        const batch = await stockIn(6_666_666, [watch, 5]);
        await expectSaved(correctPrice(batch, 7_777_777));
        for (const path of ['', `/${String(productId)}`, `/${String(productId)}/history`]) {
            const url = `/api/products${path}`;
            expect(await (await main.request(url)).text()).toContain('7777777');
            const answer = await sales.request(url);
            expect(answer.status).toBe(200);
            expect(await answer.text()).not.toMatch(/6666666|7777777|wholesale/);
        }
    });

    it('cannot change stock or open a batch', async () => {
        const watch = await addOne();
        const batch = await stockIn(1000, [watch, 5]);
        const path = `/${String(productId)}`;
        const requests: [string, string, object?][] = [
            ['POST', `${path}/stock`, {}],
            ['POST', `${path}/counts`, {}],
            ['GET', `${path}/stock/${String(batch)}`],
            ['PUT', `${path}/stock/${String(batch)}`, { price: 1 }],
        ];
        for (const [method, url, body] of requests) {
            await expectProblem(send(method, url, body, sales), 404, 'not_found');
        }
    });

    it('does not see the history of a deleted product', async () => {
        await addOne();
        await expectSaved(send('DELETE', `/${String(productId)}`));
        await expectProblem(sales.request(`/api/products/${String(productId)}/history`), 404, 'not_found');
    });
});
