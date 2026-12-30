import { randomUUID } from 'node:crypto';
import { newOrderCode } from '@shop/contracts';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { batches, entries } from '../src/modules/inventory/schema.ts';
import { orderHistory, orders } from '../src/modules/orders/schema.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, saved, sendJson, signInAs } from './test-app.ts';

type User = Awaited<ReturnType<typeof signInAs>>;

interface Order {
    version: number;
    state: string;
    lines: { variantId: number; name: string; price: number; quantity: number }[];
    goods: number;
    discount: number;
    total: number;
    cost: number;
    profit: number;
    history: { kind: string; oldPrice: number | null; newPrice: number | null }[];
}

interface Period {
    sales: number;
    profit: number;
    orders: number;
    losses: number;
}

interface Report {
    today: Period;
    month: Period;
    lastMonth: Period;
    owed: number;
    staff: { id: number; today: number }[];
    low: { count: number; first: { name: string }[] };
}

interface Listed {
    id: number;
    name: string;
    kind: string;
    price: number | null;
}

interface SaleVariant extends Listed {
    productId: number;
    left: number | null;
}

const chargerId = 1;
const nothing = { sales: 0, profit: 0, orders: 0, losses: 0 };

let database: Awaited<ReturnType<typeof startDatabase>>;
let main: User;
let sales: User;
let charger = 0;
let copy = 0;
let repair = 0;
let repairId = 0;

beforeEach(async () => {
    database = await startDatabase();
    await openShop(database.db);
    const app = createTestApp(database);
    main = await signInAs(app, database.db, 'main');
    sales = await signInAs(app, database.db, 'sales');
    charger = await addGoods(chargerId, 'Charger', 18_000);
    await stockIn(chargerId, charger, 11_000, 5);
    await addService('Copy');
    await addService('Repair');
    copy = (await findForSale('Copy')).id;
    const found = await findForSale('Repair');
    repair = found.id;
    repairId = found.productId;
});
afterEach(() => database.stop());

async function read<T>(path: string, user = main) {
    return (await (await saved(Promise.resolve(user.request(path)))).json()) as T;
}

function goods(id: number, name: string, price: number) {
    return {
        id,
        currency: 'IQD',
        name,
        price,
        description: '',
        optionName: '',
        searchWords: '',
        categoryId: null,
        kind: 'public',
        barcode: '',
        colors: [{ name: '', picture: `products/${String(id)}/0123456789ab`, deleted: false }],
        values: [],
    };
}

async function addGoods(id: number, name: string, price: number) {
    await saved(sendJson(main, 'POST', '/api/main/products', goods(id, name, price)));
    return (await findForSale(name)).id;
}

async function addService(name: string) {
    await saved(sendJson(main, 'POST', '/api/main/services', { name, currency: 'IQD' }));
}

async function stockIn(productId: number, variantId: number, price: number, quantity: number) {
    const body = { code: randomUUID(), price, note: '', lines: [{ variantId, quantity }] };
    await saved(sendJson(main, 'POST', `/api/main/products/${String(productId)}/stock`, body));
}

async function findForSale(name: string, user = sales) {
    const { variants } = await read<{ variants: SaleVariant[] }>(`/api/products/variants/search?q=${name}`, user);
    const [found] = variants;
    if (!found) throw new Error(`${name} was not found`);
    return found;
}

async function chargersLeft() {
    return (await findForSale('Charger')).left;
}

async function countEntries() {
    return database.db.$count(entries);
}

const line = (variantId: number, quantity: number, price: number) => ({ variantId, quantity, price });
const oneCharger = () => line(charger, 1, 18_000);
const oneRepair = (price = 15_000) => line(repair, 1, price);

type Line = ReturnType<typeof line>;

function direct(lines: object[], price: number, change: object = {}) {
    return { code: newOrderCode(), kind: 'direct', lines, price, ...change };
}

function delivery(lines: Line[], price: number) {
    return direct(lines, price, { kind: 'delivery', phone: '07700000000', place: '', deliveryFee: 6000 });
}

const send = (order: object) => sendJson(sales, 'POST', '/api/orders', order);

async function confirm(order: object) {
    return ((await (await saved(send(order))).json()) as { id: number }).id;
}

async function open(id: number) {
    return (await read<{ order: Order }>(`/api/orders/${String(id)}`)).order;
}

async function move(id: number, ...states: string[]) {
    for (const state of states) {
        const { version } = await open(id);
        await saved(sendJson(main, 'POST', `/api/orders/${String(id)}/state`, { version, state }));
    }
}

async function edit(id: number, lines: Line[], price: number) {
    const { version } = await open(id);
    const sent = { version, lines, price, phone: '07700000000', place: '', deliveryFee: 6000 };
    return sendJson(sales, 'PUT', `/api/orders/${String(id)}`, sent);
}

async function report() {
    return (await read<{ report: Report }>('/api/main/reports')).report;
}

async function countOrders() {
    return database.db.$count(orders);
}

describe('selling a service', () => {
    it('makes the whole price profit and writes nothing in the stock', async () => {
        const before = await countEntries();
        const id = await confirm(direct([line(copy, 20, 250), oneRepair()], 20_000));
        expect(await open(id)).toMatchObject({ goods: 20_000, cost: 0, profit: 20_000 });
        expect((await report()).today).toMatchObject({ sales: 20_000, profit: 20_000, orders: 1, losses: 0 });
        expect(await countEntries()).toBe(before);
    });

    it('takes only the goods of a mixed order from the stock', async () => {
        const id = await confirm(direct([line(copy, 20, 250), oneRepair(), oneCharger()], 38_000));
        expect(await open(id)).toMatchObject({ total: 38_000, cost: 11_000, profit: 27_000 });
        expect(await chargersLeft()).toBe(4);
    });

    it('takes the discount from the order as a whole', async () => {
        const id = await confirm(direct([oneRepair(), oneCharger()], 30_000));
        expect(await open(id)).toMatchObject({ discount: 3000, cost: 11_000, profit: 19_000 });
        expect((await report()).staff).toMatchObject([{ id: sales.id, today: 30_000 }]);
    });

    it('shows a loss when the whole order is given for free', async () => {
        await confirm(direct([oneRepair(), oneCharger()], 0));
        expect((await report()).today).toMatchObject({ sales: 0, profit: -11_000, orders: 1, losses: 0 });
    });

    it('accepts work for free', async () => {
        await confirm(direct([oneRepair(0)], 0));
        expect((await report()).today).toMatchObject({ ...nothing, orders: 1 });
    });

    it('counts a part that is sold beside the work at its own cost', async () => {
        const screen = await addGoods(2, 'Screen', 55_000);
        await stockIn(2, screen, 38_000, 4);
        const id = await confirm(direct([line(screen, 1, 55_000), oneRepair()], 70_000));
        expect(await open(id)).toMatchObject({ total: 70_000, cost: 38_000, profit: 32_000 });
        expect((await findForSale('Screen')).left).toBe(3);
    });

    it('keeps the first price when the same order is sent twice', async () => {
        const order = direct([oneRepair()], 15_000);
        const id = await confirm(order);
        const again = await saved(send({ ...order, lines: [oneRepair(20_000)], price: 20_000 }));
        expect(await again.json()).toEqual({ id, repeated: true });
        expect(await countOrders()).toBe(1);
        expect(await open(id)).toMatchObject({ total: 15_000 });
    });
});

describe('an order that is refused', () => {
    afterEach(async () => {
        expect(await countOrders()).toBe(0);
        expect(await chargersLeft()).toBe(5);
    });

    it.each([[null], [undefined], [-5], [1.5]])('has the price %s for a service', async (price) => {
        const lines = [{ variantId: repair, quantity: 1, price }];
        await expectProblem(send(direct(lines, 0)), 400, 'invalid_input');
    });

    it('has another price for goods', async () => {
        await expectProblem(send(direct([line(charger, 1, 17_000)], 17_000)), 409, 'price_changed');
    });

    it('has the same service twice', async () => {
        await expectProblem(send(direct([oneRepair(), oneRepair(10_000)], 25_000)), 400, 'invalid_input');
    });

    it('has a price above the sum of its lines', async () => {
        await expectProblem(send(direct([oneRepair()], 15_001)), 400, 'invalid_input');
    });

    it('has more goods than are left', async () => {
        const lines = [oneRepair(), line(charger, 6, 18_000)];
        await expectProblem(send(direct(lines, 123_000)), 409, 'not_enough_stock');
    });
});

it('accepts a service up to the largest quantity and price', async () => {
    expect(await open(await confirm(direct([line(copy, 100_000, 250)], 25_000_000)))).toMatchObject({
        profit: 25_000_000,
    });
    await expectProblem(send(direct([line(copy, 100_001, 250)], 25_000_250)), 400, 'invalid_input');
    const largest = 10_000_000_000;
    expect(await open(await confirm(direct([oneRepair(largest)], largest)))).toMatchObject({ total: largest });
    await expectProblem(send(direct([line(repair, 2, largest)], 2 * largest)), 400, 'invalid_input');
});

describe('cancelling', () => {
    it('leaves the month of the sale and returns only the goods', async () => {
        const id = await confirm(direct([line(copy, 20, 250), oneRepair(), oneCharger()], 38_000));
        const lastMonth = sql`date_trunc('month', now(), 'Asia/Baghdad') - interval '1 second'`;
        await database.db.update(orderHistory).set({ at: lastMonth }).where(eq(orderHistory.orderNumber, id));
        await database.db.update(shopSettings).set({ cancelDays: 60 });
        expect(await report()).toMatchObject({
            month: nothing,
            lastMonth: { sales: 38_000, profit: 27_000, orders: 1, losses: 0 },
        });

        await move(id, 'cancelled');
        expect(await report()).toMatchObject({ month: nothing, lastMonth: nothing });
        expect(await chargersLeft()).toBe(5);
    });

    it('works for an order with only a service, also after the service is deleted', async () => {
        const before = await countEntries();
        const id = await confirm(direct([oneRepair()], 15_000));
        await saved(sendJson(main, 'DELETE', `/api/main/products/${String(repairId)}`));
        await move(id, 'cancelled');
        expect((await report()).today).toMatchObject(nothing);
        expect(await countEntries()).toBe(before);
    });
});

describe('a delivery', () => {
    it('makes the company owe the price without the fee, until it is paid', async () => {
        const id = await confirm(delivery([oneRepair(), oneCharger()], 30_000));
        await move(id, 'out', 'delivered');
        expect(await open(id)).toMatchObject({ total: 36_000, profit: 19_000 });
        expect((await report()).owed).toBe(30_000);

        await move(id, 'paid');
        expect((await report()).owed).toBe(0);
        await move(id, 'delivered');
        expect((await report()).owed).toBe(30_000);
        await move(id, 'paid', 'cancelled');
        expect(await report()).toMatchObject({ owed: 0, today: nothing });
        expect(await chargersLeft()).toBe(5);
    });

    it('is settled and returned with the others, without touching the stock', async () => {
        const id = await confirm(delivery([oneRepair(), oneCharger()], 30_000));
        await move(id, 'out', 'delivered');
        const before = await countEntries();
        const answer = await saved(sendJson(main, 'POST', '/api/main/orders/owed', { excluded: [] }));
        const owed = (await answer.json()) as { count: number; amount: number };
        expect(owed).toMatchObject({ count: 1, amount: 30_000 });
        const paid = await saved(sendJson(main, 'POST', '/api/main/orders/payments', { ...owed, excluded: [] }));
        const payment = (await paid.json()) as { id: number };
        expect(await open(id)).toMatchObject({ state: 'paid', profit: 19_000 });
        expect((await report()).owed).toBe(0);

        await saved(sendJson(main, 'POST', `/api/main/orders/payments/${String(payment.id)}/undo`));
        expect(await open(id)).toMatchObject({ state: 'delivered', profit: 19_000 });
        expect((await report()).owed).toBe(30_000);
        expect(await countEntries()).toBe(before);
    });

    it('is settled when it holds only free work', async () => {
        const id = await confirm(delivery([oneRepair(0)], 0));
        await move(id, 'out', 'delivered');
        const answer = await saved(sendJson(main, 'POST', '/api/main/orders/owed', { excluded: [] }));
        const owed = (await answer.json()) as { count: number; amount: number };
        expect(owed).toMatchObject({ count: 1, amount: 0 });
        await saved(sendJson(main, 'POST', '/api/main/orders/payments', { ...owed, excluded: [] }));
        expect(await open(id)).toMatchObject({ state: 'paid' });
    });
});

describe('editing an order', () => {
    let id = 0;

    beforeEach(async () => {
        id = await confirm(delivery([oneRepair(), oneCharger()], 33_000));
        await saved(edit(id, [oneRepair(20_000), oneCharger()], 38_000));
    });

    it('takes a new price for the service', async () => {
        const order = await open(id);
        expect(order).toMatchObject({ profit: 27_000, lines: [{ price: 20_000 }, { price: 18_000 }] });
        expect(order.history[0]).toMatchObject({ kind: 'edited', oldPrice: 33_000, newPrice: 38_000 });
        expect(await chargersLeft()).toBe(4);
    });

    it('can remove the service and take more goods', async () => {
        await saved(edit(id, [line(charger, 2, 18_000)], 36_000));
        expect(await open(id)).toMatchObject({ cost: 22_000, profit: 14_000 });
        expect(await chargersLeft()).toBe(3);
        await move(id, 'cancelled');
        expect(await chargersLeft()).toBe(5);
    });

    it('can remove the goods and keep the service', async () => {
        await saved(edit(id, [oneRepair(20_000)], 20_000));
        expect(await open(id)).toMatchObject({ cost: 0, profit: 20_000 });
        expect(await chargersLeft()).toBe(5);
    });

    it('keeps the name that the service had at the sale', async () => {
        await saved(sendJson(main, 'PUT', `/api/main/services/${String(repairId)}`, { name: 'Mending' }));
        await saved(edit(id, [oneRepair(25_000), oneCharger()], 43_000));
        expect((await open(id)).lines[0]).toMatchObject({ name: 'Repair', price: 25_000 });
    });

    it('can change the price of a deleted service, but not take more of it', async () => {
        await saved(sendJson(main, 'DELETE', `/api/main/products/${String(repairId)}`));
        await saved(edit(id, [oneRepair(25_000), oneCharger()], 43_000));
        expect(await open(id)).toMatchObject({ total: 49_000, profit: 32_000 });
        await expectProblem(edit(id, [line(repair, 2, 25_000), oneCharger()], 68_000), 409, 'product_deleted');
    });
});

describe('the service itself', () => {
    const service = () => `/api/main/services/${String(repairId)}`;
    const product = () => `/api/main/products/${String(repairId)}`;

    it('has no price for the staff, in the lists and in the order screen', async () => {
        for (const user of [main, sales]) {
            const { products } = await read<{ products: Listed[] }>('/api/products', user);
            expect(products.find(({ id }) => id === repairId)).toMatchObject({ kind: 'service', price: null });
            expect(await findForSale('Repair', user)).toMatchObject({ kind: 'service', price: null, left: null });
        }
        const path = `/api/products/variants?ids=${String(repair)}`;
        expect(await read(path)).toMatchObject({ variants: [{ price: null, left: null }] });
    });

    it('is renamed and deleted without changing what was sold', async () => {
        const id = await confirm(direct([line(copy, 20, 250), oneRepair(), oneCharger()], 38_000));
        const before = await report();
        await saved(sendJson(main, 'PUT', service(), { name: 'Mending' }));
        expect(await findForSale('Mending')).toMatchObject({ id: repair });
        await saved(sendJson(main, 'DELETE', product()));

        expect((await open(id)).lines[1]).toMatchObject({ name: 'Repair', price: 15_000 });
        expect(await report()).toEqual(before);
        await expectProblem(sendJson(main, 'PUT', service(), { name: 'Repair' }), 404, 'not_found');
        await expectProblem(main.request(service()), 404, 'not_found');
        await expectProblem(send(direct([oneRepair()], 15_000)), 409, 'product_deleted');
    });

    it('comes back from the deleted ones', async () => {
        await saved(sendJson(main, 'DELETE', product()));
        const { products } = await read<{ products: Listed[] }>('/api/main/products/deleted');
        expect(products).toMatchObject([{ id: repairId, name: 'Repair', kind: 'service', price: null }]);
        await saved(sendJson(main, 'POST', `${product()}/restore`));
        expect(await findForSale('Repair')).toMatchObject({ id: repair });
    });

    it('never becomes a product, and a product never becomes a service', async () => {
        const { version, colors } = (
            await read<{ product: { version: number; colors: object[] } }>(`/api/main/products/${String(chargerId)}`)
        ).product;
        const change = {
            ...goods(chargerId, 'Charger', 18_000),
            version,
            colors: colors.map((color) => ({ ...color, name: '' })),
            barcodes: [],
            hidePieces: false,
        };
        await saved(sendJson(main, 'PUT', `/api/main/products/${String(chargerId)}`, change));
        for (const kind of ['public', 'hidden']) {
            await expectProblem(sendJson(main, 'PUT', product(), { ...change, kind }), 404, 'not_found');
        }
        const toService = { ...change, kind: 'service' };
        const charging = `/api/main/products/${String(chargerId)}`;
        await expectProblem(sendJson(main, 'PUT', charging, toService), 400, 'invalid_input');
        const added = { ...goods(2, 'Fee', 0), kind: 'service' };
        await expectProblem(sendJson(main, 'POST', '/api/main/products', added), 400, 'invalid_input');
        const chargerAsService = `/api/main/services/${String(chargerId)}`;
        await expectProblem(sendJson(main, 'PUT', chargerAsService, { name: 'Fee' }), 404, 'not_found');
        expect(await findForSale('Charger')).toMatchObject({ kind: 'public', left: 5 });
        expect(await findForSale('Repair')).toMatchObject({ kind: 'service' });
    });

    it('takes no stock', async () => {
        const before = [await database.db.$count(batches), await countEntries()];
        const lines = [{ variantId: repair, quantity: 3 }];
        const stock = { code: randomUUID(), price: 100, note: '', lines };
        await expectProblem(sendJson(main, 'POST', `${product()}/stock`, stock), 404, 'not_found');
        const counts = { note: '', lines: [{ variantId: repair, recorded: 0, counted: 3 }] };
        await expectProblem(sendJson(main, 'POST', `${product()}/counts`, counts), 404, 'not_found');
        expect([await database.db.$count(batches), await countEntries()]).toEqual(before);
    });

    it('is never running low', async () => {
        await confirm(direct([oneRepair(), line(charger, 3, 18_000)], 69_000));
        expect((await report()).low).toMatchObject({ count: 1, first: [{ name: 'Charger' }] });
    });

    it('has no product page, for both roles', async () => {
        for (const user of [main, sales]) {
            const path = `/api/products/${String(repairId)}`;
            await expectProblem(user.request(path), 404, 'not_found');
            await expectProblem(user.request(`${path}/history`), 404, 'not_found');
        }
    });

    it('belongs to the main role', async () => {
        const added = { name: 'Fee', currency: 'IQD' };
        await expectProblem(sendJson(sales, 'POST', '/api/main/services', added), 404, 'not_found');
        await expectProblem(sales.request(service()), 404, 'not_found');
        await expectProblem(sendJson(sales, 'PUT', service(), { name: 'Fee' }), 404, 'not_found');
        await expectProblem(sendJson(sales, 'DELETE', product()), 404, 'not_found');
        await expectProblem(sendJson(main, 'PUT', service(), { name: ' ' }), 400, 'invalid_input');
    });
});

it('locks the currency, so the prices of sold services keep their meaning', async () => {
    await database.db.update(shopSettings).set({ currencyLocked: false });
    const dollars = { name: 'Fee', currency: 'USD' };
    await expectProblem(sendJson(main, 'POST', '/api/main/services', dollars), 409, 'currency_changed');
    await addService('Fee');
    const [shop] = await database.db.select().from(shopSettings);
    expect(shop?.currencyLocked).toBe(true);
});
