import { randomUUID } from 'node:crypto';
import { newOrderCode } from '@shop/contracts';
import { count, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lockVariants } from '../src/modules/catalog/index.ts';
import { variants } from '../src/modules/catalog/schema.ts';
import { entries } from '../src/modules/inventory/schema.ts';
import { orderHistory, orderLines, orders } from '../src/modules/orders/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, sendJson, signInAs } from './test-app.ts';

type User = Awaited<ReturnType<typeof signInAs>>;

interface Order {
    id: number;
    lines: { name: string; label: string; price: number; quantity: number; picture: string }[];
    history: { by: string; at: string }[];
}

let database: Awaited<ReturnType<typeof startDatabase>>;
let main: User;
let sales: User;
let productId = 500;
let black = 0;
let red = 0;

beforeAll(async () => {
    database = await startDatabase();
    const app = createTestApp(database);
    await openShop(database.db);
    main = await signInAs(app, database.db, 'main');
    sales = await signInAs(app, database.db, 'sales');
});
afterAll(() => database.stop());

beforeEach(async () => {
    productId += 1;
    await saved(sendJson(main, 'POST', '/api/main/products', product(['Black', 'Red'])));
    [black, red] = (await productVariants()).map(({ id }) => id) as [number, number];
    await stockIn(600, [black, 5], [red, 5]);
});

function product(colors: string[]) {
    return {
        id: productId,
        currency: 'IQD',
        name: `Watch ${String(productId)}`,
        price: 1000,
        description: '',
        optionName: '',
        searchWords: '',
        barcode: '',
        colors: colors.map((name) => ({
            name,
            picture: `products/${String(productId)}/0123456789ab`,
            deleted: false,
        })),
        values: [],
    };
}

async function saved(response: Promise<Response>) {
    const answer = await response;
    expect(answer.status, await answer.clone().text()).toBeLessThan(300);
    return answer;
}

async function read<T>(path: string, user = main) {
    return (await (await saved(Promise.resolve(user.request(path)))).json()) as T;
}

async function productVariants() {
    const { product: found } = await read<{ product: { variants: { id: number; quantity: number }[] } }>(
        `/api/products/${String(productId)}`,
    );
    return found.variants;
}

async function left() {
    return (await productVariants()).map(({ quantity }) => quantity);
}

async function stockIn(price: number, ...lines: [variantId: number, quantity: number][]) {
    const sent = lines.map(([variantId, quantity]) => ({ variantId, quantity }));
    const path = `/api/main/products/${String(productId)}/stock`;
    await saved(sendJson(main, 'POST', path, { code: randomUUID(), price, note: '', lines: sent }));
}

async function edit(change: object) {
    const path = `/api/main/products/${String(productId)}`;
    const { product: current } = await read<{ product: object }>(path);
    const texts = { description: '', optionName: '', searchWords: '' };
    await saved(sendJson(main, 'PUT', path, { ...current, ...texts, barcodes: [], hidePieces: true, ...change }));
}

const line = (variantId: number, quantity = 1, price = 1000) => ({ variantId, quantity, price });

function direct(change: object = {}) {
    return { code: newOrderCode(), kind: 'direct', lines: [line(black)], price: 1000, ...change };
}

function delivery(change: object = {}) {
    return direct({ kind: 'delivery', phone: '0770 000 0000', place: 'Karrada', deliveryFee: 250, ...change });
}

function send(order: object, user = sales) {
    return sendJson(user, 'POST', '/api/orders', order);
}

async function confirm(order: object, user = sales) {
    return (await (await saved(send(order, user))).json()) as { id: number; repeated: boolean };
}

async function open(id: number, user = main) {
    return (await read<{ order: Order }>(`/api/orders/${String(id)}`, user)).order;
}

async function rowCounts() {
    const tables = [orders, orderLines, orderHistory, entries];
    return Promise.all(tables.map(async (table) => (await database.db.select({ n: count() }).from(table))[0]?.n));
}

async function expectNoTrace(order: object, status: number, code: string) {
    const before = await rowCounts();
    await expectProblem(send(order), status, code);
    expect(await rowCounts()).toEqual(before);
}

async function found(typed: string) {
    const answer = await read<{ orders: { id: number }[] }>(`/api/orders/search?q=${encodeURIComponent(typed)}`);
    return answer.orders.map(({ id }) => id);
}

describe('the code of a link', () => {
    const readCode = (code: string, user = sales) => read<{ order: object | null }>(`/api/orders/code/${code}`, user);

    it('gives the order that has it and who confirmed it, also when it is cancelled', async () => {
        const order = delivery();
        expect(await readCode(order.code)).toEqual({ order: null });

        const { id } = await confirm(order, main);
        const confirmed = { order: { id, by: 'main@example.com', at: expect.any(String) as string } };
        expect(await readCode(order.code)).toEqual(confirmed);

        await database.db.update(orders).set({ state: 'cancelled' }).where(eq(orders.id, id));
        expect(await readCode(order.code)).toEqual(confirmed);
    });

    it('refuses a code of another shape', async () => {
        await expectProblem(sales.request('/api/orders/code/k7x2'), 400, 'invalid_input');
    });
});

describe('confirming', () => {
    it('saves a direct sale as paid, without anything of a delivery', async () => {
        const { id, repeated } = await confirm({ ...delivery(), kind: 'direct', state: 'new', price: 900 });
        expect(id).toBeGreaterThan(1000);
        expect(repeated).toBe(false);
        expect(await open(id)).toMatchObject({
            kind: 'direct',
            state: 'paid',
            phone: null,
            place: null,
            deliveryFee: 0,
            goods: 1000,
            discount: 100,
            total: 900,
        });
        expect(await left()).toEqual([4, 5]);
    });

    it('saves a delivery as new, with its first history entry', async () => {
        const lines = [line(red, 2), line(black)];
        const { id } = await confirm(delivery({ lines, price: 2500 }));
        const order = await open(id);
        expect(order).toMatchObject({ state: 'new', phone: '07700000000', place: 'Karrada', total: 2750 });
        expect(order.lines.map(({ label, quantity }) => [label, quantity])).toEqual([
            ['Red', 2],
            ['Black', 1],
        ]);
        expect(order.history).toMatchObject([{ kind: 'created', by: 'sales@example.com' }]);
        expect(await left()).toEqual([4, 3]);
    });

    it('makes one order when it is pressed twice, together or later', async () => {
        const order = direct();
        const answers = await Promise.all([confirm(order), confirm(order), confirm(order)]);
        const [first] = answers;
        expect(new Set(answers.map(({ id }) => id)).size).toBe(1);
        expect(answers.filter(({ repeated }) => !repeated)).toHaveLength(1);
        expect(await confirm({ ...order, lines: [line(red, 3)], price: 3000 })).toEqual({
            id: first.id,
            repeated: true,
        });
        expect(await open(first.id)).toMatchObject({ lines: [{ label: 'Black', quantity: 1 }], total: 1000 });
        expect(await left()).toEqual([4, 5]);
    });

    it('makes one order when two people confirm the same link together', async () => {
        const order = delivery();
        const answers = await Promise.all([confirm(order, main), confirm(order, sales)]);
        const first = answers[0].repeated ? answers[1] : answers[0];
        expect(answers.map(({ id }) => id)).toEqual([first.id, first.id]);
        expect(answers.filter(({ repeated }) => repeated)).toHaveLength(1);
        const by = first === answers[0] ? 'main@example.com' : 'sales@example.com';
        expect((await open(first.id)).history).toMatchObject([{ kind: 'created', by }]);
        expect(await left()).toEqual([4, 5]);
    });

    it('leads to the saved order even when its last piece is gone or its price changed', async () => {
        const order = direct({ lines: [line(black, 5)], price: 5000 });
        const { id } = await confirm(order);
        await edit({ price: 2000 });
        expect(await confirm(order)).toEqual({ id, repeated: true });
    });

    it('lets the same code be used after a refusal', async () => {
        const order = direct({ lines: [line(black, 6)], price: 6000 });
        await expectNoTrace(order, 409, 'not_enough_stock');
        expect(await confirm({ ...order, lines: [line(black, 5)], price: 5000 })).toMatchObject({ repeated: false });
    });

    it('refuses the whole order when one product is short', async () => {
        await expectNoTrace(direct({ lines: [line(black), line(red, 6)], price: 7000 }), 409, 'not_enough_stock');
        expect(await left()).toEqual([5, 5]);
    });

    it('refuses a price that is no longer the one on the screen', async () => {
        const order = direct();
        await edit({ price: 1200 });
        await expectNoTrace(order, 409, 'price_changed');
        await confirm({ ...order, lines: [line(black, 1, 1200)], price: 1200 });
    });

    it('refuses a deleted product and a deleted color', async () => {
        const path = `/api/main/products/${String(productId)}`;
        const { product: current } = await read<{ product: { colors: { name: string }[] } }>(path);
        await edit({ colors: current.colors.map((color) => ({ ...color, deleted: color.name === 'Red' })) });
        await expectNoTrace(direct({ lines: [line(black), line(red)], price: 2000 }), 409, 'product_deleted');
        await saved(sendJson(main, 'DELETE', path));
        await expectNoTrace(direct(), 409, 'product_deleted');
    });

    it('refuses a product deleted while the sale waits for it', async () => {
        const { sale } = await database.db.transaction(async (tx) => {
            await lockVariants(tx, [black]);
            const waiting = send(direct());
            await new Promise((resolve) => setTimeout(resolve, 200));
            await tx.update(variants).set({ deletedAt: new Date() }).where(eq(variants.id, black));
            return { sale: waiting };
        });
        await expectProblem(sale, 409, 'product_deleted');
    });

    it.each([
        ['no lines', () => direct({ lines: [], price: 0 })],
        ['the same variant twice', () => direct({ lines: [line(black), line(black)] })],
        ['a quantity of zero', () => direct({ lines: [line(black, 0)], price: 0 })],
        ['a very large quantity', () => direct({ lines: [line(black, 100_001)] })],
        ['a very large number', () => direct({ lines: [line(black, 1, 1e300)] })],
        ['an unknown variant', () => direct({ lines: [line(2_000_000_000)] })],
        ['a negative price', () => direct({ price: -1 })],
        ['a price above the goods', () => direct({ price: 1001 })],
        ['a code of another shape', () => direct({ code: 'short' })],
        ['an unknown kind', () => direct({ kind: 'gift' })],
        ['a delivery without a phone', () => delivery({ phone: ' ' })],
        ['a phone with letters', () => delivery({ phone: 'call Ali' })],
        ['a short phone', () => delivery({ phone: '00077' })],
        ['a phone of zeros', () => delivery({ phone: '0000000000' })],
        ['a negative delivery fee', () => delivery({ deliveryFee: -1 })],
    ])('refuses %s', async (_, order) => {
        await expectNoTrace(order(), 400, 'invalid_input');
    });

    it('accepts the whole goods as a discount', async () => {
        const { id } = await confirm(direct({ price: 0 }));
        expect(await open(id)).toMatchObject({ total: 0, discount: 1000, profit: -600 });
    });
});

describe('at the same moment', () => {
    it('sells the last piece once', async () => {
        await confirm(direct({ lines: [line(black, 4)], price: 4000 }));
        const answers = await Promise.all(Array.from({ length: 8 }, () => send(direct())));
        expect(answers.map(({ status }) => status).sort((a, b) => a - b)).toEqual([200, ...Array<number>(7).fill(409)]);
        expect(await left()).toEqual([0, 5]);
    });

    it('confirms the same products in the opposite order without a deadlock', async () => {
        await stockIn(600, [black, 15], [red, 15]);
        const pairs = Array.from({ length: 20 }, (_, index) =>
            index % 2 ? [line(black), line(red)] : [line(red), line(black)],
        );
        await Promise.all(pairs.map((lines) => confirm(direct({ lines, price: 2000 }))));
        expect(await left()).toEqual([0, 0]);
    });
});

describe('an order', () => {
    it('stays as it was sold when the product changes', async () => {
        const { id } = await confirm(direct());
        const before = await open(id);
        const path = `/api/main/products/${String(productId)}`;
        const { product: current } = await read<{ product: { colors: object[] } }>(path);
        await edit({
            name: 'Other',
            price: 5000,
            colors: current.colors.map((color, index) => ({ ...color, name: `New ${String(index)}` })),
        });
        await saved(sendJson(main, 'DELETE', path));
        expect(await open(id)).toEqual(before);
        expect(before.lines).toMatchObject([{ name: `Watch ${String(productId)}`, label: 'Black', price: 1000 }]);
    });

    it('shows cost and profit to the main role only, without the delivery fee', async () => {
        const { id } = await confirm(delivery({ lines: [line(black, 2)], price: 1900 }));
        expect(await open(id)).toMatchObject({ cost: 1200, profit: 700, total: 2150 });
        expect(await open(id, sales)).not.toHaveProperty('cost');
        for (const path of [`/${String(id)}`, '?state=new', '/search?q=0770']) {
            const answer = await saved(Promise.resolve(sales.request(`/api/orders${path}`)));
            expect(await answer.text()).not.toMatch(/cost|profit|wholesale/);
        }
    });

    it('has no profit when it is cancelled', async () => {
        const { id } = await confirm(direct());
        await database.db.update(orders).set({ state: 'cancelled' }).where(eq(orders.id, id));
        expect(await open(id)).not.toHaveProperty('profit');
    });

    it('is not found with a wrong number', async () => {
        await expectProblem(main.request('/api/orders/999'), 404, 'not_found');
        await expectProblem(main.request('/api/orders/x'), 400, 'invalid_input');
    });
});

describe('the list', () => {
    it('shows one state, newest first, page by page', async () => {
        const { id: first } = await confirm(delivery());
        await database.db.execute(sql`
            with added as (
                insert into orders (code, kind, state, price)
                select 'list' || n, 'direct', 'out', 1 from generate_series(1, 60) n returning id
            )
            insert into order_history (order_number, user_id, kind) select id, ${main.id}, 'created' from added`);
        const page = (query: string) => read<{ orders: { id: number }[] }>(`/api/orders?state=${query}`);
        const { orders: top } = await page('out');
        const { orders: rest } = await page(`out&before=${String(top.at(-1)?.id)}`);
        const ids = [...top, ...rest].map(({ id }) => id);
        expect([top.length, rest.length]).toEqual([50, 10]);
        expect(ids).toEqual([...ids].sort((a, b) => b - a));
        expect((await page('new')).orders[0]).toMatchObject({ id: first, place: 'Karrada', total: 1250 });
        expect(await read('/api/orders/counts')).toMatchObject({ counts: { out: 60 } });
        await expectProblem(main.request('/api/orders?state=lost'), 400, 'invalid_input');
    });
});

describe('search', () => {
    it.each([
        ['٠٧٧١ ٢٣٤ ٥٦٧٨', '07712345678'],
        ['+964 (771) 234-5679', '+9647712345679'],
        ['00964 771 234 5670', '+9647712345670'],
    ])('saves %s in one form and finds it however it is typed', async (typed, phone) => {
        const { id } = await confirm(delivery({ phone: typed }));
        expect(await open(id)).toMatchObject({ phone });
        const local = phone.replace(/^(\+964|0)/, '');
        for (const text of [`0${local}`, `+964${local}`, `00964 ${local}`, local, `0${local.slice(0, 3)}`]) {
            expect(await found(text), text).toContain(id);
        }
        expect(await found('0772')).not.toContain(id);
    });

    it('finds an order by its number first, in any state', async () => {
        const { id } = await confirm(direct());
        await confirm(delivery({ phone: `0770${String(id)}00` }));
        expect((await found(`#${String(id)}`))[0]).toBe(id);
        expect(await found(String(id))).toHaveLength(2);
    });

    it('does not take a short number for a part of a longer one', async () => {
        const { id } = await confirm(delivery({ phone: '0234567' }));
        expect(await found('0234567')).toContain(id);
        expect(await found('0780 234 5678')).not.toContain(id);
    });

    it('finds nothing for other text', async () => {
        for (const typed of ['0', '+', '%', 'Karrada']) expect(await found(typed)).toEqual([]);
    });
});

describe('products for the order screen', () => {
    const search = (typed: string) =>
        read<{ variants: { id: number; label: string; left: number }[] }>(
            `/api/products/variants/search?q=${encodeURIComponent(typed)}`,
            sales,
        );

    it('gives each live variant its own row, and a scanned code its own variant alone', async () => {
        const name = `Watch ${String(productId)}`;
        expect((await search(name)).variants).toMatchObject([
            { id: black, name, label: 'Black', price: 1000, left: 5, deleted: false },
            { id: red, label: 'Red' },
        ]);
        const label = `https://shop.example/products/${String(productId)}?v=${String(red)}`;
        expect((await search(label)).variants).toMatchObject([{ id: red }]);
    });

    it('gives every variant of a product that has more of them than one page', async () => {
        productId += 1;
        const names = (kind: string, length: number) => Array.from({ length }, (_, n) => `${kind} ${String(n + 1)}`);
        const large = product(names('Color', 8));
        const values = names('Size', 7).map((name) => ({ name, deleted: false }));
        await saved(sendJson(main, 'POST', '/api/main/products', { ...large, optionName: 'Size', values }));

        const labels = (await search(large.name)).variants.map(({ label }) => label);
        expect(new Set(labels).size).toBe(56);
        expect(labels.at(-1)).toBe('Color 8 · Size 7');
    });

    it('reads chosen variants again, also deleted ones, without a wholesale price', async () => {
        await saved(sendJson(main, 'DELETE', `/api/main/products/${String(productId)}`));
        const path = `/api/products/variants?ids=${String(red)},${String(black)}`;
        const answer = await read<{ variants: object[] }>(path, sales);
        expect(answer.variants).toMatchObject([{ deleted: true }, { deleted: true }]);
        expect(JSON.stringify(answer)).not.toContain('wholesale');
        expect((await search(`Watch ${String(productId)}`)).variants.map(({ id }) => id)).not.toContain(black);
        await expectProblem(sales.request('/api/products/variants?ids=1,x'), 400, 'invalid_input');
    });
});
