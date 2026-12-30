import { randomUUID } from 'node:crypto';
import { newOrderCode, pageSize } from '@shop/contracts';
import { eq, sql, type SQL } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { entries } from '../src/modules/inventory/schema.ts';
import { orderHistory } from '../src/modules/orders/schema.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { users } from '../src/modules/users/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, sendJson, signInAs } from './test-app.ts';

type User = Awaited<ReturnType<typeof signInAs>>;

interface Period {
    sales: number;
    profit: number;
    orders: number;
    losses: number;
}

interface Low {
    id: number;
    productId: number;
    name: string;
    label: string;
    left: number;
}

interface Report {
    today: Period;
    month: Period;
    lastMonth: Period;
    owed: number;
    staff: { name: string; today: number; month: number; lastMonth: number }[];
    low: { count: number; first: Low[] };
}

let database: Awaited<ReturnType<typeof startDatabase>>;
let main: User;
let sales: User;
let watch = 0;

beforeEach(async () => {
    database = await startDatabase();
    const app = createTestApp(database);
    await openShop(database.db);
    main = await signInAs(app, database.db, 'main');
    sales = await signInAs(app, database.db, 'sales');
    [watch] = (await addProduct(1, 'Watch')) as [number];
});
afterEach(() => database.stop());

async function saved(response: Promise<Response>) {
    const answer = await response;
    expect(answer.status, await answer.clone().text()).toBeLessThan(300);
    return answer;
}

async function read<T>(path: string) {
    return (await (await saved(Promise.resolve(main.request(path)))).json()) as T;
}

async function report() {
    return (await read<{ report: Report }>('/api/main/reports')).report;
}

async function addProduct(id: number, name: string, colors = ['']) {
    await saved(
        sendJson(main, 'POST', '/api/main/products', {
            id,
            currency: 'IQD',
            name,
            price: 20_000,
            description: '',
            optionName: '',
            searchWords: '',
            categoryId: null,
            kind: 'public',
            barcode: '',
            colors: colors.map((color) => ({
                name: color,
                picture: `products/${String(id)}/0123456789ab`,
                deleted: false,
            })),
            values: [],
        }),
    );
    const { product } = await read<{ product: { variants: { id: number }[] } }>(`/api/products/${String(id)}`);
    return product.variants.map((variant) => variant.id);
}

async function stockIn(price: number, quantity: number, variantId = watch, productId = 1) {
    const lines = [{ variantId, quantity }];
    const path = `/api/main/products/${String(productId)}/stock`;
    await saved(sendJson(main, 'POST', path, { code: randomUUID(), price, note: '', lines }));
}

async function correctCount(recorded: number, counted: number) {
    const lines = [{ variantId: watch, recorded, counted }];
    await saved(sendJson(main, 'POST', '/api/main/products/1/counts', { note: '', lines }));
}

async function sell(quantity: number, price: number, user = sales, details: object = { kind: 'direct' }) {
    const lines = [{ variantId: watch, quantity, price: 20_000 }];
    const order = { code: newOrderCode(), lines, price, ...details };
    return ((await (await saved(sendJson(user, 'POST', '/api/orders', order))).json()) as { id: number }).id;
}

const delivery = { kind: 'delivery', phone: '07700000000', place: 'Karrada', deliveryFee: 6000 };

async function open(id: number) {
    return (await read<{ order: { version: number; profit: number } }>(`/api/orders/${String(id)}`)).order;
}

async function move(id: number, ...states: string[]) {
    for (const state of states) {
        const { version } = await open(id);
        await saved(sendJson(sales, 'POST', `/api/orders/${String(id)}/state`, { version, state }));
    }
}

const startOf = (period: 'day' | 'month') => sql`date_trunc(${period}, now(), 'Asia/Baghdad')`;

async function confirmedAt(id: number, at: SQL) {
    await database.db.update(orderHistory).set({ at }).where(eq(orderHistory.orderNumber, id));
}

const startOfLastMonth = (zone = 'Asia/Baghdad') =>
    sql`(date_trunc('month', now() at time zone ${zone}) - interval '1 month') at time zone ${zone}`;

const nothing = { sales: 0, profit: 0, orders: 0, losses: 0 };

describe('the worked example', () => {
    beforeEach(async () => {
        await stockIn(10_000, 2);
        await stockIn(12_000, 5);
    });

    it('follows a corrected wholesale price and an edit, as the order itself does', async () => {
        const id = await sell(3, 45_000, sales, delivery);
        const sold = { sales: 45_000, profit: 13_000, orders: 1, losses: 0 };
        expect(await report()).toMatchObject({ today: sold, month: sold });

        const { history } = await read<{ history: { id: number }[] }>('/api/products/1/history');
        const batchB = history.find((row) => 'price' in row && row.price === 12_000);
        await saved(sendJson(main, 'PUT', `/api/main/products/1/stock/${String(batchB?.id)}`, { price: 11_000 }));
        const corrected = await report();
        expect(corrected.month.profit).toBe(14_000);
        expect(corrected.month.profit).toBe((await open(id)).profit);

        const lines = [{ variantId: watch, quantity: 2, price: 20_000 }];
        const edited = { version: 1, phone: '07700000000', place: '', deliveryFee: 6000, lines, price: 30_000 };
        await saved(sendJson(main, 'PUT', `/api/orders/${String(id)}`, edited));
        const after = await report();
        expect(after.month).toEqual({ sales: 30_000, profit: 10_000, orders: 1, losses: 0 });
        expect(after.staff).toEqual([
            { id: sales.id, name: 'sales@example.com', today: 30_000, month: 30_000, lastMonth: 0 },
        ]);
    });

    it('leaves the day it was confirmed when it is cancelled', async () => {
        const id = await sell(3, 45_000);
        await move(id, 'cancelled');
        expect(await report()).toMatchObject({ today: nothing, month: nothing, lastMonth: nothing, staff: [] });
    });

    it('takes nothing from this month when an order of an earlier month is cancelled', async () => {
        const old = await sell(3, 45_000, sales, delivery);
        await confirmedAt(old, sql`${startOf('month')} - interval '1 second'`);
        await sell(1, 20_000);
        const before = await report();
        expect(before.month).toEqual({ sales: 20_000, profit: 8000, orders: 1, losses: 0 });
        expect(before.lastMonth).toEqual({ sales: 45_000, profit: 13_000, orders: 1, losses: 0 });

        await move(old, 'cancelled');
        const { today, month } = before;
        const staff = before.staff.map((person) => ({ ...person, lastMonth: 0 }));
        expect(await report()).toMatchObject({ today, month, lastMonth: nothing, staff });
    });
});

describe('the periods', () => {
    beforeEach(() => stockIn(10_000, 10));

    it('start at midnight in the time zone of the shop', async () => {
        const id = await sell(1, 20_000);
        await confirmedAt(id, startOf('day'));
        expect((await report()).today.orders).toBe(1);

        await confirmedAt(id, sql`${startOf('day')} - interval '1 second'`);
        expect((await report()).today.orders).toBe(0);

        const ordersAt = async (at: SQL) => {
            await confirmedAt(id, at);
            const { month, lastMonth } = await report();
            return [month.orders, lastMonth.orders];
        };
        expect(await ordersAt(startOf('month'))).toEqual([1, 0]);
        expect(await ordersAt(sql`${startOf('month')} - interval '1 second'`)).toEqual([0, 1]);
        expect(await ordersAt(startOfLastMonth())).toEqual([0, 1]);
        expect(await ordersAt(sql`${startOfLastMonth()} - interval '1 second'`)).toEqual([0, 0]);
    });

    it('move with the time zone', async () => {
        const id = await sell(1, 20_000);
        const kiritimati = sql`date_trunc('day', now(), 'Pacific/Kiritimati')`;
        await confirmedAt(id, sql`${kiritimati} - interval '1 second'`);
        await database.db.update(shopSettings).set({ timeZone: 'Pacific/Kiritimati' });
        expect((await report()).today.orders).toBe(0);

        await confirmedAt(id, kiritimati);
        expect((await report()).today.orders).toBe(1);

        const lastMonth = startOfLastMonth('Pacific/Kiritimati');
        await confirmedAt(id, lastMonth);
        expect((await report()).lastMonth.orders).toBe(1);
        await confirmedAt(id, sql`${lastMonth} - interval '1 second'`);
        expect((await report()).lastMonth.orders).toBe(0);
    });

    it('count losses on the date of the entry', async () => {
        await correctCount(10, 8);
        const lost = { ...nothing, losses: 20_000 };
        expect(await report()).toMatchObject({ today: lost, month: lost });

        const move = (at: SQL) => database.db.update(entries).set({ at }).where(eq(entries.kind, 'fix'));
        await move(sql`${startOf('day')} - interval '1 second'`);
        expect((await report()).today).toEqual(nothing);
        await move(sql`${startOf('month')} - interval '1 second'`);
        expect(await report()).toMatchObject({ month: nothing, lastMonth: lost });
        await move(sql`${startOfLastMonth()} - interval '1 second'`);
        expect((await report()).lastMonth).toEqual(nothing);
    });
});

it('counts losses at the price of each batch, beside the profit, less what was found', async () => {
    await stockIn(10_000, 2);
    await stockIn(12_000, 5);
    await correctCount(7, 4);
    await correctCount(4, 6);
    await sell(1, 20_000);
    expect((await report()).month).toEqual({ sales: 20_000, profit: 8000, orders: 1, losses: 8000 });
});

it('forgets a loss that was corrected, and goes below zero when the mistake was made last month', async () => {
    await stockIn(10_000, 10);
    await correctCount(10, 1);
    await database.db
        .update(entries)
        .set({ at: sql`${startOf('month')} - interval '1 second'` })
        .where(eq(entries.kind, 'fix'));
    await correctCount(1, 10);
    const found = { ...nothing, losses: -90_000 };
    expect(await report()).toMatchObject({ today: found, month: found, lastMonth: { ...nothing, losses: 90_000 } });

    await database.db
        .update(entries)
        .set({ at: startOf('month') })
        .where(eq(entries.kind, 'fix'));
    expect(await report()).toMatchObject({ month: nothing, lastMonth: nothing });
});

it('gives each order to the person who created it, the highest first', async () => {
    await stockIn(10_000, 10);
    await database.db.update(users).set({ name: 'Ali' }).where(eq(users.id, sales.id));
    await sell(1, 20_000, main);
    const id = await sell(2, 35_000, sales, delivery);
    await confirmedAt(id, startOf('month'));
    await saved(sendJson(main, 'POST', `/api/main/users/${String(sales.id)}/ban`));

    const [former] = await database.db.insert(users).values({ email: 'former@example.com', role: 'sales' }).returning();
    const old = await sell(1, 15_000, main);
    const created = { at: startOfLastMonth(), userId: former?.id };
    await database.db.update(orderHistory).set(created).where(eq(orderHistory.orderNumber, old));

    const { staff, month, lastMonth } = await report();
    expect(staff.map((person) => [person.name, person.month, person.lastMonth])).toEqual([
        ['Ali', 35_000, 0],
        ['main@example.com', 20_000, 0],
        ['former@example.com', 0, 15_000],
    ]);
    expect([month.sales, lastMonth.sales]).toEqual([55_000, 15_000]);

    await confirmedAt(id, sql`${startOf('day')} - interval '1 second'`);
    const soldToday = (await report()).staff.filter(({ today }) => today > 0);
    expect(soldToday.map((person) => [person.name, person.today])).toEqual([['main@example.com', 20_000]]);
});

it('owes what was delivered and not paid, whatever its month, without the fee', async () => {
    await stockIn(10_000, 10);
    const old = await sell(1, 19_000, sales, delivery);
    const recent = await sell(2, 40_000, sales, delivery);
    await sell(1, 20_000, sales, delivery);
    await sell(1, 20_000);
    expect((await report()).owed).toBe(0);

    await move(old, 'out', 'delivered');
    await move(recent, 'out', 'delivered');
    await confirmedAt(old, sql`now() - interval '90 days'`);
    expect((await report()).owed).toBe(59_000);
});

it('lists what is sold out or running low, the fewest first', async () => {
    const colors = ['Black', 'Red', 'Blue', 'Green', 'White'];
    const [black, red, blue, green] = (await addProduct(2, 'Phone', colors)) as [number, number, number, number];
    await stockIn(10_000, 3, black, 2);
    await stockIn(10_000, 4, red, 2);
    await stockIn(10_000, 1, blue, 2);
    await stockIn(10_000, 1, green, 2);
    await stockIn(10_000, 1);
    await sell(1, 20_000);

    const path = '/api/main/products/2';
    const { product } = await read<{ product: { colors: { name: string }[] } }>(path);
    const edited = product.colors.map((color) => ({ ...color, deleted: color.name === 'Green' }));
    const texts = { description: '', optionName: '', searchWords: '' };
    await saved(sendJson(main, 'PUT', path, { ...product, ...texts, colors: edited, barcodes: [], hidePieces: true }));

    const { low } = await report();
    expect(low.count).toBe(3);
    expect(low.first.map(({ name, label, left }) => [name, label, left])).toEqual([
        ['Watch', '', 0],
        ['Phone', 'Blue', 1],
        ['Phone', 'Black', 3],
    ]);
});

it('lists every low variant once over the pages, also when the last one shown leaves the list', async () => {
    const colors = Array.from({ length: 20 }, (_, index) => `Color ${String(index)}`);
    const live: { id: number; left: number }[] = [];
    for (let productId = 11; productId <= 17; productId += 1) {
        const added = await addProduct(productId, 'Phone', colors);
        const lines = added.map((variantId) => ({ variantId, quantity: 1 + (variantId % 3) }));
        const stock = { code: randomUUID(), price: 10_000, note: '', lines };
        await saved(sendJson(main, 'POST', `/api/main/products/${String(productId)}/stock`, stock));
        if (productId === 14) await saved(sendJson(main, 'DELETE', '/api/main/products/14'));
        else live.push(...lines.map(({ variantId, quantity }) => ({ id: variantId, left: quantity })));
    }
    const { low } = await report();
    expect(low.count).toBe(120);

    const next = async ({ left, id }: Low) =>
        (await read<{ low: Low[] }>(`/api/main/reports/low?left=${String(left)}&after=${String(id)}`)).low;
    const last = low.first.at(-1) as Low;
    await stockIn(10_000, 3, last.id, last.productId);
    const pages = [low.first];
    while (pages.at(-1)?.length === pageSize) pages.push(await next(pages.at(-1)?.at(-1) as Low));
    expect(pages.map(({ length }) => length)).toEqual([25, 25, 25, 25, 20]);
    const shown = pages.flat().map(({ id, left }) => ({ id, left }));
    expect(shown).toEqual(live.toSorted((a, b) => a.left - b.left || a.id - b.id));
    expect(await next(pages.at(-1)?.at(-1) as Low)).toEqual([]);
});

it('shows zeros in a shop without sales', async () => {
    const empty = { today: nothing, month: nothing, lastMonth: nothing, owed: 0, staff: [] };
    expect(await report()).toEqual({ ...empty, low: { count: 0, first: [] } });
});

it('adds up large amounts exactly', async () => {
    await stockIn(5001, 100_000);
    await stockIn(5001, 100_000);
    await sell(100_000, 2_000_000_000);
    await sell(99_999, 1_999_980_000);
    await correctCount(1, 0);
    const sold = { sales: 3_999_980_000, profit: 2_999_785_001, orders: 2, losses: 5001 };
    expect((await report()).month).toEqual(sold);
});

it('is not found for sales', async () => {
    await expectProblem(sales.request('/api/main/reports'), 404, 'not_found');
    await expectProblem(sales.request('/api/main/reports/low?left=0&after=1'), 404, 'not_found');
});
