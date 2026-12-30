import { randomUUID } from 'node:crypto';
import { newOrderCode, pageSize } from '@shop/contracts';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sumExpenses } from '../src/modules/expenses/index.ts';
import { entries } from '../src/modules/inventory/schema.ts';
import { orderHistory } from '../src/modules/orders/schema.ts';
import { getSettings } from '../src/modules/settings/index.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, saved, sendJson, signInAs } from './test-app.ts';

type User = Awaited<ReturnType<typeof signInAs>>;

interface Expense {
    id: number;
    amount: number;
    reason: string;
    paidOn: string;
    by: string;
    cancelledAt: string | null;
    cancelledBy?: string;
}

interface Period {
    sales: number;
    profit: number;
    orders: number;
    losses: number;
    expenses: number;
    net: number;
}

interface Report {
    today: Period;
    month: Period;
    lastMonth: Period;
    year: Period;
    lastYear: Period;
    staff: unknown[];
}

const path = '/api/main/expenses';
const nothing = { sales: 0, profit: 0, orders: 0, losses: 0, expenses: 0, net: 0 };

let database: Awaited<ReturnType<typeof startDatabase>>;
let main: User;
let sales: User;

beforeEach(async () => {
    database = await startDatabase();
    await openShop(database.db);
    const app = createTestApp(database);
    main = await signInAs(app, database.db, 'main');
    sales = await signInAs(app, database.db, 'sales');
});
afterEach(() => database.stop());

async function read<T>(address: string) {
    return (await (await saved(Promise.resolve(main.request(address)))).json()) as T;
}

const report = async () => (await read<{ report: Report }>('/api/main/reports')).report;
const list = async (query = '') => (await read<{ expenses: Expense[] }>(`${path}${query}`)).expenses;

function dayIn(timeZone: string, daysLater = 0) {
    const day = new Date(new Intl.DateTimeFormat('sv', { timeZone }).format());
    day.setUTCDate(day.getUTCDate() + daysLater);
    return day.toISOString().slice(0, 10);
}

const today = () => dayIn('Asia/Baghdad');

const inBaghdad = (day: string) => new Date(`${day}T00:00:00+03:00`);

function dayBefore(day: string) {
    return new Date(Date.parse(day) - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function firstDays() {
    const month = `${today().slice(0, 7)}-01`;
    const year = `${today().slice(0, 4)}-01-01`;
    const lastMonth = `${dayBefore(month).slice(0, 7)}-01`;
    const lastYear = `${dayBefore(year).slice(0, 4)}-01-01`;
    return { month, lastMonth, year, lastYear };
}

const send = (expense: object, user = main) =>
    sendJson(user, 'POST', path, {
        code: randomUUID(),
        currency: 'IQD',
        amount: 10_000,
        reason: 'Rent',
        paidOn: today(),
        ...expense,
    });

async function add(amount: number, paidOn = today(), reason = 'Rent') {
    const response = await saved(send({ amount, paidOn, reason }));
    return ((await response.json()) as { expense: Expense }).expense;
}

const cancel = (id: number, user = main) => sendJson(user, 'POST', `${path}/${String(id)}/cancel`);

async function addGoods(price: number, batches: [cost: number, pieces: number][]) {
    const color = { name: '', picture: 'products/1/0123456789ab', deleted: false };
    const texts = { description: '', optionName: '', searchWords: '', barcode: '' };
    const goods = { ...texts, id: 1, currency: 'IQD', name: 'Goods', price, categoryId: null, kind: 'public' };
    await saved(sendJson(main, 'POST', '/api/main/products', { ...goods, colors: [color], values: [] }));
    const variantId = await findVariant('Goods');
    for (const [cost, quantity] of batches) {
        const stockIn = { code: randomUUID(), price: cost, note: '', lines: [{ variantId, quantity }] };
        await saved(sendJson(main, 'POST', '/api/main/products/1/stock', stockIn));
    }
    return variantId;
}

async function addService() {
    await saved(sendJson(main, 'POST', '/api/main/services', { name: 'Repair', currency: 'IQD' }));
    return findVariant('Repair');
}

async function findVariant(name: string) {
    const { variants } = await read<{ variants: { id: number }[] }>(`/api/products/variants/search?q=${name}`);
    return variants[0]?.id ?? 0;
}

async function correctCount(variantId: number, recorded: number, counted: number) {
    const lines = [{ variantId, recorded, counted }];
    await saved(sendJson(main, 'POST', '/api/main/products/1/counts', { note: '', lines }));
}

async function sell(variantId: number, price: number, quantity = 1, details: object = { kind: 'direct' }) {
    const lines = [{ variantId, quantity, price }];
    const order = { code: newOrderCode(), lines, price: price * quantity, ...details };
    return ((await (await saved(sendJson(sales, 'POST', '/api/orders', order))).json()) as { id: number }).id;
}

const delivery = (deliveryFee: number) => ({ kind: 'delivery', phone: '07700000000', place: '', deliveryFee });

const confirmedAt = (id: number, at: Date) =>
    database.db.update(orderHistory).set({ at }).where(eq(orderHistory.orderNumber, id));

describe('the net', () => {
    it('is zero in a shop without sales and expenses (E1)', async () => {
        const periods = { today: nothing, month: nothing, lastMonth: nothing, year: nothing, lastYear: nothing };
        expect(await report()).toMatchObject(periods);
    });

    it('goes below zero on a day with a large expense (E2)', async () => {
        await sell(await addService(), 60_000);
        await add(500_000);
        const day = { sales: 60_000, profit: 60_000, orders: 1, losses: 0, expenses: 500_000, net: -440_000 };
        expect(await report()).toMatchObject({ today: day, month: day, year: day });
    });

    it('is the sales profit less losses and expenses (E3)', async () => {
        const goods = await addGoods(2_000_000, [
            [1_100_000, 1],
            [38_000, 1],
        ]);
        await sell(goods, 2_000_000);
        await correctCount(goods, 1, 0);
        await add(500_000);
        await add(50_000);
        const month = { sales: 2_000_000, profit: 900_000, orders: 1, losses: 38_000, expenses: 550_000, net: 312_000 };
        expect((await report()).month).toEqual(month);
    });

    it('rises when missing pieces are found (E4)', async () => {
        const goods = await addGoods(10_000, [[5000, 1]]);
        await correctCount(goods, 1, 2);
        await sell(await addService(), 100_000);
        await add(20_000);
        expect((await report()).month).toMatchObject({ losses: -5000, net: 85_000 });
    });

    it('takes no expense from a stock-in (E14)', async () => {
        await sell(await addGoods(18_000, [[11_000, 10]]), 18_000, 10);
        expect((await report()).month).toMatchObject({ profit: 70_000, expenses: 0, net: 70_000 });
    });

    it('leaves out the fee that the customer pays, and counts the one that the shop pays (E15, E16)', async () => {
        const goods = await addGoods(18_000, [[11_000, 2]]);
        await sell(goods, 18_000, 1, delivery(6000));
        expect((await report()).month).toMatchObject({ profit: 7000, expenses: 0, net: 7000 });

        await sell(goods, 18_000, 1, delivery(0));
        await add(6000);
        expect((await report()).month).toMatchObject({ profit: 14_000, expenses: 6000, net: 8000 });
    });

    it('takes off a part that was bought for one repair (E17)', async () => {
        await sell(await addService(), 70_000);
        await add(38_000);
        expect((await report()).month).toMatchObject({ profit: 70_000, expenses: 38_000, net: 32_000 });
    });

    it('takes off a part from the stock when its count is corrected (E18)', async () => {
        const goods = await addGoods(50_000, [[38_000, 4]]);
        await sell(await addService(), 70_000);
        await correctCount(goods, 4, 3);
        expect((await report()).month).toMatchObject({ profit: 70_000, losses: 38_000, net: 32_000 });
    });

    it('takes a large purchase whole from the month it was paid in (E19)', async () => {
        const service = await addService();
        const { month, lastMonth } = firstDays();
        await confirmedAt(await sell(service, 40_000), inBaghdad(lastMonth));
        await sell(service, 40_000);
        await add(50_000, dayBefore(month));
        const result = await report();
        expect([result.lastMonth.net, result.month.net]).toEqual([-10_000, 40_000]);
        expect(result.year.net + result.lastYear.net).toBe(30_000);
    });

    it('falls in its own month when an old order is cancelled, and the expenses stay (E22)', async () => {
        const days = firstDays();
        const id = await sell(await addService(), 40_000, 1, delivery(0));
        await confirmedAt(id, inBaghdad(days.lastMonth));
        await add(10_000, dayBefore(days.month));
        expect((await report()).lastMonth).toMatchObject({ profit: 40_000, expenses: 10_000, net: 30_000 });

        await saved(sendJson(sales, 'POST', `/api/orders/${String(id)}/state`, { version: 1, state: 'cancelled' }));
        expect(await report()).toMatchObject({
            lastMonth: { ...nothing, expenses: 10_000, net: -10_000 },
            month: nothing,
        });
    });

    it('does not change what each person sold (E24)', async () => {
        const service = await addService();
        await sell(service, 40_000);
        const { staff } = await report();
        await add(10_000);
        expect((await report()).staff).toEqual(staff);
        expect(staff).toHaveLength(1);
    });
});

describe('the day', () => {
    async function sums(timeZone: string, from: Date, before?: Date) {
        return sumExpenses(database.db, timeZone, from, before);
    }

    it('counts at the borders of fixed months and years (E5, E6, E19, E20, E21)', async () => {
        await add(1, '2024-12-31');
        await add(20, '2025-01-01');
        await add(300, '2025-02-28');
        await add(4000, '2025-03-01');
        const [january, february, march] = ['2025-01-01', '2025-02-01', '2025-03-01'].map(inBaghdad) as [
            Date,
            Date,
            Date,
        ];
        const sum = (from: Date, before?: Date) => sums('Asia/Baghdad', from, before);
        expect(await sum(march)).toBe(4000);
        expect(await sum(february, march)).toBe(300);
        expect(await sum(january)).toBe(4320);
        expect(await sum(january, february)).toBe(20);
        expect(await sum(inBaghdad('2024-12-01'), january)).toBe(1);
        expect(await sum(inBaghdad('2024-01-01'), january)).toBe(1);
        expect(await sum(inBaghdad('2025-03-02'))).toBe(0);
    });

    it.each([
        ['Asia/Baghdad', '2025-03-31T21:00:00Z'],
        ['America/New_York', '2025-04-01T04:00:00Z'],
        ['Pacific/Kiritimati', '2025-03-31T10:00:00Z'],
    ])('starts with the first of the month in %s (E7)', async (timeZone, start) => {
        await add(1, '2025-03-31');
        await add(20, '2025-04-01');
        expect(await sums(timeZone, new Date(start))).toBe(20);
        expect(await sums(timeZone, new Date('2025-01-01T12:00:00Z'), new Date(start))).toBe(1);
    });

    it('counts at the borders of the months and years of the report (E5, E6, E20)', async () => {
        const days = firstDays();
        await add(1, days.month);
        await add(20, dayBefore(days.month));
        const months = await report();
        expect([months.month.expenses, months.lastMonth.expenses]).toEqual([1, 20]);
        expect(months.year.expenses + months.lastYear.expenses).toBe(21);

        for (const { id } of await list()) await saved(cancel(id));
        await add(300, days.year);
        await add(4000, dayBefore(days.year));
        const years = await report();
        expect([years.year.expenses, years.lastYear.expenses]).toEqual([300, 4000]);
    });

    it('counts sales, losses and expenses of last year from its first day to its last', async () => {
        const days = firstDays();
        const goods = await addGoods(18_000, [[11_000, 5]]);
        const lastSecondBefore = (day: string) => new Date(inBaghdad(day).getTime() - 1000);
        for (const at of [inBaghdad(days.lastYear), lastSecondBefore(days.year)]) {
            await confirmedAt(await sell(goods, 18_000), at);
        }
        await confirmedAt(await sell(goods, 18_000), lastSecondBefore(days.lastYear));
        await correctCount(goods, 2, 1);
        await database.db
            .update(entries)
            .set({ at: inBaghdad(days.lastYear) })
            .where(eq(entries.kind, 'fix'));
        await add(1000, days.lastYear);
        await add(200, dayBefore(days.year));
        await add(30, dayBefore(days.lastYear));
        const { year, lastYear } = await report();
        expect(lastYear).toEqual({
            sales: 36_000,
            profit: 14_000,
            orders: 2,
            losses: 11_000,
            expenses: 1200,
            net: 1800,
        });
        expect(year).toEqual(nothing);
    });

    it('counts yesterday in no sum of today', async () => {
        await add(1);
        await add(20, dayIn('Asia/Baghdad', -1));
        expect((await report()).today.expenses).toBe(1);
    });

    it.each(['Asia/Baghdad', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
        'is at most today in %s (E7, E8)',
        async (timeZone) => {
            await database.db.update(shopSettings).set({ timeZone });
            await expectProblem(send({ paidOn: dayIn(timeZone, 1) }), 400, 'invalid_input');
            expect(await list()).toEqual([]);

            await add(10_000, dayIn(timeZone));
            expect((await report()).today.expenses).toBe(10_000);
        },
    );
});

describe('adding', () => {
    it('refuses an amount or a text that is missing or wrong (E9)', async () => {
        for (const amount of [0, -5, 1.5, null, undefined]) await expectProblem(send({ amount }), 400, 'invalid_input');
        for (const reason of ['', '   ', undefined]) await expectProblem(send({ reason }), 400, 'invalid_input');
        for (const paidOn of ['', '2025-02-30', '28/02/2025', '0026-12-30', '0000-01-01', undefined]) {
            await expectProblem(send({ paidOn }), 400, 'invalid_input');
        }
        expect(await list()).toEqual([]);
        expect(await add(10_000, '2000-01-01')).toMatchObject({ paidOn: '2000-01-01' });
    });

    it('accepts an amount up to the limit (E10)', async () => {
        await add(10_000_000_000);
        await expectProblem(send({ amount: 10_000_000_001 }), 400, 'invalid_input');
        expect((await report()).today).toMatchObject({ expenses: 10_000_000_000, net: -10_000_000_000 });
    });

    it('saves one expense when it is sent twice (E11)', async () => {
        const code = randomUUID();
        const answers = await Promise.all([saved(send({ code })), saved(send({ code }))]);
        answers.push(await saved(send({ code })));
        const [first, ...others] = await Promise.all(answers.map((answer) => answer.json()));
        expect(others).toEqual([first, first]);
        expect(await list()).toHaveLength(1);
        expect((await report()).today.expenses).toBe(10_000);
    });

    it('locks the currency, and refuses an amount that was typed in another one', async () => {
        await expectProblem(send({ currency: 'USD' }), 409, 'currency_changed');
        expect((await getSettings(database.db)).currencyLocked).toBe(false);
        await add(10_000);
        expect((await getSettings(database.db)).currencyLocked).toBe(true);
    });

    it('lists the newest entry first, whatever its day, page by page', async () => {
        for (let amount = 1; amount <= pageSize + 2; amount++) await add(amount, dayIn('Asia/Baghdad', -amount));
        const first = await list();
        const last = first.at(-1)?.id ?? 0;
        const amounts = [...first, ...(await list(`?before=${String(last)}`))].map(({ amount }) => amount);
        expect(first).toHaveLength(pageSize);
        expect(amounts).toEqual(Array.from({ length: pageSize + 2 }, (_, index) => pageSize + 2 - index));
    });
});

describe('cancelling', () => {
    it('takes the expense from its own month, and keeps it in the list (E12)', async () => {
        const endOfLastMonth = dayBefore(firstDays().month);
        const wrong = await add(5_000_000, endOfLastMonth);
        await saved(cancel(wrong.id));
        await add(500_000, endOfLastMonth);
        const { month, lastMonth } = await report();
        expect([month.expenses, lastMonth.expenses]).toEqual([0, 500_000]);

        const [right, kept] = await list();
        expect(right).toMatchObject({ amount: 500_000, cancelledAt: null, by: 'main@example.com' });
        expect(right).not.toHaveProperty('cancelledBy');
        const details = { id: wrong.id, amount: 5_000_000, paidOn: endOfLastMonth, cancelledBy: 'main@example.com' };
        expect(kept).toMatchObject(details);
        expect(kept?.cancelledAt).not.toBeNull();
    });

    it('keeps the first person and time when it is repeated (E13)', async () => {
        const { id } = await add(10_000);
        const owner = await signInAs(createTestApp(database), database.db, 'owner');
        await saved(cancel(id));
        const [first] = await list();
        await database.db.execute(sql`select pg_sleep(0.01)`);
        expect(await (await saved(cancel(id, owner))).json()).toEqual({ expense: first });
        expect(await list()).toEqual([first]);
    });

    it('does not find an expense that never existed', async () => {
        await expectProblem(cancel(1), 404, 'not_found');
    });
});

it('is not found for sales (E23)', async () => {
    const { id } = await add(10_000);
    await expectProblem(sales.request(path), 404, 'not_found');
    await expectProblem(send({}, sales), 404, 'not_found');
    await expectProblem(cancel(id, sales), 404, 'not_found');
    expect(await list()).toMatchObject([{ id, cancelledAt: null }]);
});
