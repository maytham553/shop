import { randomUUID } from 'node:crypto';
import { newOrderCode } from '@shop/contracts';
import { asc, count, eq, inArray, sql, sum } from 'drizzle-orm';
import { Client } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { lockVariants } from '../src/modules/catalog/index.ts';
import { variants } from '../src/modules/catalog/schema.ts';
import { entries } from '../src/modules/inventory/schema.ts';
import { orderHistory, orderLines, orders } from '../src/modules/orders/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, saved, sendJson, signInAs } from './test-app.ts';

type User = Awaited<ReturnType<typeof signInAs>>;

interface Order {
    id: number;
    version: number;
    state: string;
    lines: { variantId: number; name: string; label: string; price: number; quantity: number; picture: string }[];
    history: { kind: string; by: string; at: string }[];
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
        categoryId: null,
        kind: 'public',
        barcode: '',
        colors: colors.map((name) => ({
            name,
            picture: `products/${String(productId)}/0123456789ab`,
            deleted: false,
        })),
        values: [],
    };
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

async function step(id: number, state: string, user = sales, version?: number) {
    const seen = version ?? (await open(id)).version;
    return sendJson(user, 'POST', `/api/orders/${String(id)}/state`, { version: seen, state });
}

async function change(id: number, changes: object, version?: number) {
    const seen = version ?? (await open(id)).version;
    const sent = { phone: '0770 000 0000', place: 'Karrada', deliveryFee: 250, version: seen, ...changes };
    return sendJson(sales, 'PUT', `/api/orders/${String(id)}`, sent);
}

async function batchCounts() {
    const rows = await database.db
        .select({ batchId: entries.batchId, variantId: entries.variantId, left: sum(entries.quantity).mapWith(Number) })
        .from(entries)
        .where(inArray(entries.variantId, [black, red]))
        .groupBy(entries.batchId, entries.variantId)
        .orderBy(asc(entries.batchId), asc(entries.variantId));
    return rows.map((row) => row.left);
}

async function setCancelDays(cancelDays: number) {
    const { settings } = await read<{ settings: object }>('/api/main/settings');
    await saved(sendJson(main, 'PUT', '/api/main/settings', { ...settings, about: '', cancelDays }));
}

async function paidAgo(id: number, seconds: number) {
    await database.db
        .update(orderHistory)
        .set({ at: sql`now() - make_interval(secs => ${seconds})` })
        .where(eq(orderHistory.orderNumber, id));
}

async function rowCounts() {
    const tables = [orders, orderLines, orderHistory, entries];
    return Promise.all(tables.map(async (table) => (await database.db.select({ n: count() }).from(table))[0]?.n));
}

async function expectNoTrace(order: object, status: number, code: string) {
    await expectNothingSaved(() => send(order), status, code);
}

async function expectNothingSaved(request: () => Promise<Response>, status: number, code: string) {
    const before = await rowCounts();
    await expectProblem(request(), status, code);
    expect(await rowCounts()).toEqual(before);
}

async function found(typed: string, before = '') {
    const answer = await read<{ orders: { id: number }[] }>(
        `/api/orders/search?q=${encodeURIComponent(typed)}${before}`,
    );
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
        const { orders: middle } = await page(`out&before=${String(top.at(-1)?.id)}`);
        const { orders: rest } = await page(`out&before=${String(middle.at(-1)?.id)}`);
        const ids = [...top, ...middle, ...rest].map(({ id }) => id);
        expect([top.length, middle.length, rest.length]).toEqual([25, 25, 10]);
        expect(ids).toEqual([...ids].sort((a, b) => b - a));
        expect((await page('new')).orders[0]).toMatchObject({ id: first, place: 'Karrada', total: 1250 });
        expect(await read('/api/orders/counts')).toMatchObject({ counts: { out: 60 } });
        await expectProblem(main.request('/api/orders?state=lost'), 400, 'invalid_input');
    });
});

describe('the steps of an order', () => {
    it('go from new to delivered, each with its person and time', async () => {
        const { id } = await confirm(delivery());
        expect(await open(id, sales)).toMatchObject({ state: 'new', steps: ['out', 'cancelled'], editable: true });
        await saved(step(id, 'out', main));
        expect(await open(id, sales)).toMatchObject({ steps: ['delivered', 'cancelled'], editable: false });
        await saved(step(id, 'delivered'));
        const order = await open(id);
        expect(order).toMatchObject({ state: 'delivered', steps: ['paid', 'cancelled'], profit: 400 });
        expect(await open(id, sales)).toMatchObject({ steps: ['cancelled'] });
        expect(order.history).toMatchObject([
            { kind: 'delivered', by: 'sales@example.com' },
            { kind: 'out', by: 'main@example.com' },
            { kind: 'created', by: 'sales@example.com' },
        ]);
    });

    it.each([
        ['new', ['new', 'delivered', 'paid'], []],
        ['out', ['new', 'out', 'paid'], []],
        ['delivered', ['new', 'out', 'delivered'], ['paid']],
        ['paid', ['new', 'out', 'paid'], ['delivered']],
        ['cancelled', ['new', 'out', 'delivered', 'paid', 'cancelled'], []],
    ] as const)('refuse every other move from %s', async (from, refused, mainOnly) => {
        const { id } = await confirm(delivery());
        await database.db.update(orders).set({ state: from }).where(eq(orders.id, id));
        for (const to of refused) await expectNothingSaved(() => step(id, to, main), 409, 'step_refused');
        for (const to of [...refused, ...mainOnly]) {
            await expectNothingSaved(() => step(id, to, sales), 409, 'step_refused');
        }
        expect(await open(id)).toMatchObject({ state: from, version: 1 });
    });

    it('are refused from an old page, for an unknown order and for an unknown state', async () => {
        const { id } = await confirm(delivery());
        await saved(step(id, 'out', main, 1));
        await expectNothingSaved(() => step(id, 'cancelled', sales, 1), 409, 'order_changed');
        await expectNothingSaved(() => step(id, 'lost'), 400, 'invalid_input');
        await expectNothingSaved(() => step(999, 'out', sales, 1), 404, 'not_found');
        expect(await left()).toEqual([4, 5]);
    });

    it('happen once when several people press together', async () => {
        const { id } = await confirm(delivery());
        const answers = await Promise.all([1, 2, 3, 4].map(() => step(id, 'out', main, 1)));
        expect(answers.map(({ status }) => status).sort((a, b) => a - b)).toEqual([204, 409, 409, 409]);
        expect((await open(id)).history).toHaveLength(2);
    });
});

describe('cancelling', () => {
    it.each(['new', 'out', 'delivered'] as const)('returns the goods of an order that is %s', async (state) => {
        await stockIn(700, [black, 5]);
        const { id } = await confirm(delivery({ lines: [line(black, 7), line(red)], price: 8000 }));
        expect(await batchCounts()).toEqual([0, 4, 3]);
        await database.db.update(orders).set({ state }).where(eq(orders.id, id));
        await saved(step(id, 'cancelled'));
        expect(await batchCounts()).toEqual([5, 5, 5]);
        const order = await open(id);
        expect(order).toMatchObject({ state: 'cancelled', steps: [], editable: false, total: 8250 });
        expect(order.history[0]).toMatchObject({ kind: 'cancelled', by: 'sales@example.com' });
        expect(order).not.toHaveProperty('profit');
    });

    it('returns the goods once when it is pressed many times', async () => {
        const { id } = await confirm(direct({ lines: [line(black, 2)], price: 2000 }));
        const answers = await Promise.all([1, 2, 3, 4].map(() => step(id, 'cancelled', sales, 1)));
        expect(answers.filter(({ status }) => status === 204)).toHaveLength(1);
        await expectNothingSaved(() => step(id, 'cancelled'), 409, 'step_refused');
        expect(await left()).toEqual([5, 5]);
    });

    it('returns the pieces of a deleted product', async () => {
        const { id } = await confirm(delivery());
        await saved(sendJson(main, 'DELETE', `/api/main/products/${String(productId)}`));
        await saved(step(id, 'cancelled'));
        expect(await batchCounts()).toEqual([5, 5]);
    });
});

describe('the period for cancelling a paid order', () => {
    const day = 24 * 60 * 60;

    it('ends after its days of 24 hours, for both roles', async () => {
        const { id } = await confirm(direct());
        await paidAgo(id, 3 * day + 1);
        expect(await open(id)).toMatchObject({ steps: [] });
        await expectNothingSaved(() => step(id, 'cancelled', main), 409, 'step_refused');
        await expectNothingSaved(() => step(id, 'cancelled', sales), 409, 'step_refused');
        await paidAgo(id, 3 * day - 60);
        expect(await open(id)).toMatchObject({ steps: ['cancelled'] });
        await saved(step(id, 'cancelled'));
    });

    it('follows the settings at once, and zero blocks it', async () => {
        const { id } = await confirm(direct());
        await setCancelDays(0);
        expect(await open(id)).toMatchObject({ steps: [] });
        await expectNothingSaved(() => step(id, 'cancelled'), 409, 'step_refused');
        await paidAgo(id, 5 * day);
        await setCancelDays(6);
        expect(await open(id)).toMatchObject({ steps: ['cancelled'] });
        await setCancelDays(3);
        await expectNothingSaved(() => step(id, 'cancelled'), 409, 'step_refused');
    });

    it('counts from the last payment of a delivery, and not before it is paid', async () => {
        const { id } = await confirm(delivery());
        await paidAgo(id, 30 * day);
        expect(await open(id)).toMatchObject({ steps: ['out', 'cancelled'] });
        await database.db.update(orders).set({ state: 'paid' }).where(eq(orders.id, id));
        expect(await open(id)).toMatchObject({ steps: ['delivered'] });
        await saved(step(id, 'delivered', main));
        await saved(step(id, 'paid', main));
        expect(await open(id)).toMatchObject({ steps: ['delivered', 'cancelled'] });
    });
});

describe('settling with the delivery company', () => {
    interface Owed {
        count: number;
        amount: number;
        proof: string;
        excluded: number[];
    }

    const ask = (excluded: number[] = [], user = main) => sendJson(user, 'POST', '/api/main/orders/owed', { excluded });
    const owed = async (excluded?: number[]) => (await (await saved(ask(excluded))).json()) as Owed;
    const pay = ({ proof, count: all, amount }: Owed, excluded: { id: number; price: number }[] = [], user = main) =>
        sendJson(user, 'POST', '/api/main/orders/payments', {
            proof,
            count: all - excluded.length,
            amount: excluded.reduce((total, { price }) => total - price, amount),
            excluded: excluded.map(({ id }) => id),
        });
    const payAll = async (...excluded: number[]) => {
        const unpaid = excluded.map((id) => ({ id, price: 1000 }));
        return (await (await saved(pay(await owed(), unpaid))).json()) as { id: number };
    };
    const undo = async (id: number, user = main) =>
        user.request(`/api/main/orders/payments/${String(id)}/undo`, { method: 'POST' });
    const stateOf = async (id: number) => (await open(id)).state;
    const kinds = async (id: number) => (await open(id)).history.map(({ kind }) => kind);

    async function bringOut(price = 1000) {
        const { id } = await confirm(delivery({ price }));
        await saved(step(id, 'out'));
        return id;
    }

    async function deliver(price?: number) {
        const id = await bringOut(price);
        await saved(step(id, 'delivered'));
        return id;
    }

    async function waitForLock() {
        await expect
            .poll(async () => {
                const { rows } = await database.db.execute(
                    sql`select from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
                );
                return rows.length;
            })
            .toBeGreaterThan(0);
    }

    beforeEach(async () => {
        await database.db.update(orders).set({ state: 'cancelled' }).where(eq(orders.state, 'delivered'));
    });

    it('counts every delivered order at its goods price after discount', async () => {
        expect(await owed()).toMatchObject({ count: 0, amount: 0, excluded: [] });
        const first = await deliver(900);
        const second = await deliver();
        await confirm(direct());
        await confirm(delivery());
        expect(await owed()).toMatchObject({ count: 2, amount: 1900 });
        expect(await read('/api/orders?state=delivered')).toMatchObject({
            orders: [
                { id: second, price: 1000, place: 'Karrada' },
                { id: first, price: 900 },
            ],
        });
    });

    it('says which excluded orders are still delivered', async () => {
        const [first, second] = [await deliver(), await deliver()];
        await saved(step(second, 'cancelled'));
        expect(await owed([first, second, 2_000_000_000])).toMatchObject({ count: 1, excluded: [first] });
    });

    it('moves all but the excluded orders, and undo brings them back', async () => {
        const [first, second, unpaid] = [await deliver(900), await deliver(), await deliver()];
        const payment = await payAll(unpaid);
        expect(await owed()).toMatchObject({ count: 1, amount: 1000 });
        expect(await open(first)).toMatchObject({
            state: 'paid',
            history: [{ kind: 'paid', by: 'main@example.com' }, {}, {}, {}],
        });

        await saved(undo(payment.id));
        expect(await owed()).toMatchObject({ count: 3, amount: 2900 });
        expect(await kinds(second)).toEqual(['unpaid', 'paid', 'delivered', 'out', 'created']);
        expect(await kinds(unpaid)).toEqual(['delivered', 'out', 'created']);
        await expectNothingSaved(() => undo(payment.id), 409, 'order_changed');
    });

    it.each([
        ['cancelled', ['cancelled']],
        ['paid', ['paid']],
        ['paid and returned', ['paid', 'delivered']],
    ])('moves nothing when an order was %s after the page was read, excluded or not', async (_, changes) => {
        const [first, changed] = [await deliver(), await deliver()];
        const seen = await owed();
        for (const state of changes) await saved(step(changed, state, main));
        await expectNothingSaved(() => pay(seen), 409, 'order_changed');
        await expectNothingSaved(() => pay(seen, [{ id: changed, price: 1000 }]), 409, 'order_changed');
        expect(await stateOf(first)).toBe('delivered');
    });

    it('moves nothing when an order arrived, or replaced another of the same price', async () => {
        const [first, second, coming] = [await deliver(), await deliver(), await bringOut()];
        const before = await owed();
        await saved(step(coming, 'delivered'));
        await expectNothingSaved(() => pay(before), 409, 'order_changed');
        await saved(step(second, 'cancelled'));
        expect(await owed()).toMatchObject({ count: before.count, amount: before.amount });
        await expectNothingSaved(() => pay(before), 409, 'order_changed');
        expect(await stateOf(first)).toBe('delivered');
    });

    it('moves nothing when the screen took an order from the total that was never in it', async () => {
        const [first, second, late] = [await deliver(), await deliver(), await bringOut(300)];
        const seen = await owed();
        await saved(step(late, 'delivered'));
        await saved(step(late, 'cancelled'));
        expect(await owed()).toEqual(seen);
        await expectNothingSaved(() => pay(seen, [{ id: late, price: 300 }]), 409, 'order_changed');
        await expectNothingSaved(() => pay({ ...seen, count: 3 }, [{ id: late, price: 300 }]), 409, 'order_changed');
        await expectNothingSaved(() => pay(seen, [{ id: late, price: 0 }]), 409, 'order_changed');
        expect([await stateOf(first), await stateOf(second)]).toEqual(['delivered', 'delivered']);
    });

    it('never pays an order that arrives while the payment waits', async () => {
        const [first, coming] = [await deliver(), await bringOut()];
        const seen = await owed();
        const paying = await database.db.transaction(async (tx) => {
            await tx.select().from(orders).where(eq(orders.id, first)).for('update');
            const started = pay(seen);
            await waitForLock();
            await saved(step(coming, 'delivered'));
            return { started };
        });
        await expectProblem(paying.started, 409, 'order_changed');
        expect([await stateOf(first), await stateOf(coming)]).toEqual(['delivered', 'delivered']);
    });

    it('undoes nothing when one order was cancelled, or returned and paid again', async () => {
        const [first, second] = [await deliver(), await deliver()];
        const { id } = await payAll();
        await saved(step(second, 'delivered', main));
        await saved(step(second, 'paid', main));
        await expectNothingSaved(() => undo(id), 409, 'order_changed');
        await saved(step(second, 'cancelled'));
        await expectNothingSaved(() => undo(id), 409, 'order_changed');
        expect(await stateOf(first)).toBe('paid');
    });

    it('undoes its own orders alone, not those paid just before or after it', async () => {
        const [before, inside, after] = [await deliver(), await deliver(), await deliver()];
        await saved(step(before, 'paid', main));
        const { id } = await payAll(after);
        await saved(step(after, 'paid', main));
        await saved(undo(id));
        expect([await stateOf(before), await stateOf(inside), await stateOf(after)]).toEqual([
            'paid',
            'delivered',
            'paid',
        ]);
    });

    it('happens once when several people settle the same list together', async () => {
        const ids = [await deliver(), await deliver(), await deliver()];
        const seen = await owed();
        const answers = await Promise.all(Array.from({ length: 8 }, () => pay(seen)));
        expect(answers.map(({ status }) => status).sort((a, b) => a - b)).toEqual([200, ...Array<number>(7).fill(409)]);
        for (const id of ids) expect(await kinds(id)).toHaveLength(4);
    });

    it('and cancelling at the same moment leave one of them done', async () => {
        for (let round = 0; round < 10; round += 1) {
            const [first, second] = [await deliver(), await deliver()];
            const seen = await owed();
            const { version } = await open(second);
            const paying = () => pay(seen);
            const cancelling = () => step(second, 'cancelled', sales, version);
            const requests = round % 2 ? [paying(), cancelling()] : [cancelling(), paying()];
            const done = (await Promise.all(requests)).filter(({ status }) => status < 300);
            expect(done).toHaveLength(1);
            const states = [await stateOf(first), await stateOf(second)];
            expect(['paid,paid', 'delivered,cancelled']).toContain(states.join());
            if (states.includes('delivered')) await payAll();
            await stockIn(600, [black, 2]);
        }
    });

    it('sends as many values to the database for many orders as for a few', async () => {
        const query = vi.spyOn(Client.prototype, 'query');
        const settle = async (amount: number) => {
            const added = Array.from({ length: 2 * amount }, () => ({
                code: newOrderCode(),
                kind: 'delivery' as const,
                state: 'delivered' as const,
                price: 1000,
            }));
            const ids = (await database.db.insert(orders).values(added).returning()).map(({ id }) => id);
            const excluded = ids.slice(amount);
            query.mockClear();
            const seen = await owed(excluded);
            expect(seen.excluded).toHaveLength(amount);
            const unpaid = excluded.map((id) => ({ id, price: 1000 }));
            const payment = (await (await saved(pay(seen, unpaid))).json()) as { id: number };
            await saved(undo(payment.id));
            return query.mock.calls.map(([statement, values]: unknown[]) => ({
                text: typeof statement === 'string' ? statement : (statement as { text: string }).text,
                values: Array.isArray(values) ? values.length : 0,
            }));
        };
        const few = await settle(2);
        const many = await settle(20);
        query.mockRestore();
        expect(few.filter(({ text }) => text.includes('update "orders"'))).toHaveLength(2);
        expect(many.map(({ values }) => values)).toEqual(few.map(({ values }) => values));
    });

    it('never returns a direct sale', async () => {
        const { id } = await confirm(direct());
        await expectNothingSaved(() => step(id, 'delivered', main), 409, 'step_refused');
        const [created] = await database.db.select().from(orderHistory).where(eq(orderHistory.orderNumber, id));
        await expectNothingSaved(() => undo(created?.id ?? 0), 404, 'not_found');
    });

    it('does not exist for sales', async () => {
        const id = await deliver();
        const seen = await owed();
        await expectProblem(ask([], sales), 404, 'not_found');
        await expectNothingSaved(() => pay(seen, [], sales), 404, 'not_found');
        const payment = await payAll();
        await expectNothingSaved(() => undo(payment.id, sales), 404, 'not_found');
        expect(await stateOf(id)).toBe('paid');
    });

    it('refuses to pay when every order is excluded', async () => {
        const id = await deliver();
        const seen = await owed();
        await expectNothingSaved(() => pay(seen, [{ id, price: 1000 }]), 400, 'invalid_input');
    });

    it('refuses a broken list of excluded orders', async () => {
        await expectProblem(ask([0]), 400, 'invalid_input');
        await expectProblem(ask(Array.from({ length: 10_001 }, (_, n) => n + 1)), 400, 'invalid_input');
    });
});

describe('editing', () => {
    it('keeps every batch right after several edits and a cancel', async () => {
        await stockIn(700, [black, 5]);
        const { id } = await confirm(delivery({ lines: [line(black, 7)], price: 7000 }));
        const edits: [lines: object[], batches: number[], cost: number][] = [
            [[line(black, 6)], [0, 5, 4], 3700],
            [[line(black, 3)], [2, 5, 5], 1800],
            [[line(black, 8), line(red)], [0, 4, 2], 5700],
            [[line(red, 2)], [5, 3, 5], 1200],
        ];
        for (const [lines, batches, cost] of edits) {
            await saved(change(id, { lines, price: 2000 }));
            expect(await batchCounts()).toEqual(batches);
            expect(await open(id)).toMatchObject({ cost, profit: 2000 - cost });
        }
        await saved(step(id, 'cancelled'));
        expect(await batchCounts()).toEqual([5, 5, 5]);
    });

    it('keeps the price and name of an old line, and gives an added one those of today', async () => {
        const { id } = await confirm(delivery());
        await edit({ name: 'Other', price: 1500 });
        await expectNothingSaved(
            () => change(id, { lines: [line(black, 2, 1500)], price: 3000 }),
            409,
            'price_changed',
        );
        await expectNothingSaved(
            () => change(id, { lines: [line(black), line(red)], price: 2000 }),
            409,
            'price_changed',
        );
        await saved(change(id, { lines: [line(black, 2), line(red, 1, 1500)], price: 3500 }));
        expect((await open(id)).lines).toMatchObject([
            { name: `Watch ${String(productId)}`, price: 1000, quantity: 2 },
            { name: 'Other', price: 1500, quantity: 1 },
        ]);
    });

    it('treats a line that was removed and saved as a new one', async () => {
        const { id } = await confirm(delivery({ lines: [line(black), line(red)], price: 2000 }));
        await saved(change(id, { lines: [line(red)], price: 1000 }));
        expect((await open(id)).lines).toMatchObject([{ variantId: red }]);
        await edit({ price: 1500 });
        await expectNothingSaved(
            () => change(id, { lines: [line(black), line(red)], price: 2000 }),
            409,
            'price_changed',
        );
        await saved(change(id, { lines: [line(red), line(black, 1, 1500)], price: 2500 }));
        expect(await open(id)).toMatchObject({ goods: 2500, lines: [{ price: 1500 }, { price: 1000 }] });
        expect(await left()).toEqual([4, 4]);
    });

    it('lets a deleted product stay or go down, but not up', async () => {
        const { id } = await confirm(delivery({ lines: [line(black, 2)], price: 2000 }));
        await saved(sendJson(main, 'DELETE', `/api/main/products/${String(productId)}`));
        await expectNothingSaved(() => change(id, { lines: [line(black, 3)], price: 3000 }), 409, 'product_deleted');
        await expectNothingSaved(
            () => change(id, { lines: [line(black, 2), line(red)], price: 3000 }),
            409,
            'product_deleted',
        );
        await saved(change(id, { lines: [line(black, 2)], price: 1900 }));
        await saved(change(id, { lines: [line(black)], price: 1000 }));
        expect(await batchCounts()).toEqual([4, 5]);
    });

    it('sells up to the last piece, and refuses more with no trace', async () => {
        const { id } = await confirm(delivery({ lines: [line(black, 4)], price: 4000 }));
        await expectNothingSaved(
            () => change(id, { lines: [line(black, 6), line(red)], price: 7000 }),
            409,
            'not_enough_stock',
        );
        expect(await open(id)).toMatchObject({ version: 1, lines: [{ quantity: 4 }] });
        await saved(change(id, { lines: [line(black, 5)], price: 5000 }));
        expect(await left()).toEqual([0, 5]);
    });

    it('changes the details alone without touching the stock', async () => {
        const { id } = await confirm(delivery());
        const before = await database.db.$count(entries);
        const details = { phone: '0780 111 2222', place: '', deliveryFee: 500 };
        await saved(change(id, { ...details, lines: [line(black)], price: 1000 }));
        expect(await database.db.$count(entries)).toBe(before);
        const order = await open(id);
        expect(order).toMatchObject({ phone: '07801112222', place: null, deliveryFee: 500, total: 1500 });
        expect(order.history[0]).toMatchObject({ kind: 'edited', by: 'sales@example.com', oldPrice: null });
        await saved(change(id, { ...details, lines: [line(black)], price: 900 }));
        expect((await open(id)).history[0]).toMatchObject({ kind: 'edited', oldPrice: 1000, newPrice: 900 });
    });

    it('is for new orders only, and never from an old page', async () => {
        const { id } = await confirm(delivery());
        const same = { lines: [line(black)], price: 1000 };
        await saved(change(id, same, 1));
        await expectNothingSaved(() => change(id, same, 1), 409, 'order_changed');
        await saved(step(id, 'out'));
        await expectNothingSaved(() => change(id, same), 409, 'step_refused');
        const { id: sale } = await confirm(direct());
        await expectNothingSaved(() => change(sale, same), 409, 'step_refused');
    });

    it.each([
        ['no lines', () => ({ lines: [], price: 0 })],
        ['a price above the goods', () => ({ lines: [line(black)], price: 1001 })],
        ['no phone', () => ({ lines: [line(black)], price: 1000, phone: '' })],
        ['an unknown variant', () => ({ lines: [line(2_000_000_000)], price: 1000 })],
    ])('refuses %s', async (_, changes) => {
        const { id } = await confirm(delivery());
        await expectNothingSaved(() => change(id, changes()), 400, 'invalid_input');
    });

    it('and cancelling at the same moment leave every batch right, whoever wins', async () => {
        await stockIn(700, [black, 5]);
        for (let round = 0; round < 10; round += 1) {
            const { id } = await confirm(delivery({ lines: [line(black, 7)], price: 7000 }));
            const editing = () => change(id, { lines: [line(black, 2), line(red, 3)], price: 5000 }, 1);
            const cancelling = () => step(id, 'cancelled', main, 1);
            const requests = round % 2 ? [editing(), cancelling()] : [cancelling(), editing()];
            const statuses = (await Promise.all(requests)).map(({ status }) => status);
            expect(statuses.toSorted((a, b) => a - b)).toEqual([204, 409]);
            const { state, version } = await open(id);
            expect(version).toBe(2);
            if (state === 'new') {
                expect(await batchCounts()).toEqual([3, 2, 5]);
                await saved(step(id, 'cancelled'));
            }
            expect(await batchCounts()).toEqual([5, 5, 5]);
        }
    });

    it('of two orders with the same products in the opposite order does not deadlock', async () => {
        await stockIn(700, [black, 15], [red, 15]);
        const made = await Promise.all(Array.from({ length: 10 }, () => confirm(delivery())));
        const answers = await Promise.all(
            made.map(({ id }, index) => {
                const lines = [line(black, 2), line(red, 2)];
                return change(id, { lines: index % 2 ? lines : lines.toReversed(), price: 4000 }, 1);
            }),
        );
        expect(answers.map(({ status }) => status)).toEqual(Array(10).fill(204));
        expect(await left()).toEqual([0, 0]);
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

    it('gives all the orders of one phone page by page, and the order with that number once', async () => {
        const { id: first } = await confirm(delivery());
        const phone = `0799${String(first)}`;
        await database.db.update(orders).set({ phone }).where(eq(orders.id, first));
        const { rows } = await database.db.execute<{ id: number }>(sql`
            with added as (
                insert into orders (code, kind, state, price, phone, place)
                select 'phone' || n, 'delivery', 'new', 1, ${phone}, 'Karrada' from generate_series(1, 120) n returning id
            )
            insert into order_history (order_number, user_id, kind)
            select id, ${main.id}, 'created' from added returning order_number as id`);
        const added = rows.map(({ id }) => id).sort((a, b) => b - a);

        for (const [typed, all] of [
            [phone, [...added, first]],
            [String(first), [first, ...added]],
        ] as const) {
            const seen: number[] = [];
            let page = await found(typed);
            while (page.length > 0) {
                seen.push(...page);
                page = await found(typed, `&before=${String(page.at(-1))}`);
            }
            expect(seen.slice(0, all.length)).toEqual(all);
            expect(new Set(seen).size).toBe(seen.length);
        }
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
