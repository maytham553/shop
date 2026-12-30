import { randomUUID } from 'node:crypto';
import { pageSize } from '@shop/contracts';
import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { colors, optionValues, products, variants } from '../src/modules/catalog/schema.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { users } from '../src/modules/users/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, sendJson, signInAs } from './test-app.ts';

type User = Awaited<ReturnType<typeof signInAs>>;

interface Color {
    id?: number;
    name: string | null;
    picture: string;
    deleted: boolean;
}

interface Value {
    id?: number;
    name: string;
    deleted: boolean;
}

interface EditedProduct {
    id: number;
    version: number;
    name: string;
    price: number;
    description: string | null;
    optionName: string | null;
    searchWords: string | null;
    categoryId: number | null;
    kind: string;
    colors: Color[];
    values: Value[];
    variants: { id: number; colorId: number; valueId: number | null; barcode: string | null }[];
}

let database: Awaited<ReturnType<typeof startDatabase>>;
let main: User;
let sales: User;
let lastId = 0;

beforeAll(async () => {
    database = await startDatabase();
    const app = createTestApp(database);
    main = await signInAs(app, database.db, 'main');
    sales = await signInAs(app, database.db, 'sales');
    await openShop(database.db);
});
afterAll(() => database.stop());
beforeEach(() => {
    lastId += 1;
});

function picture(id = lastId) {
    return `products/${String(id)}/0123456789ab`;
}

function color(name: string | null, id = lastId): Color {
    return { name, picture: picture(id), deleted: false };
}

function value(name: string): Value {
    return { name, deleted: false };
}

function newProduct() {
    return {
        id: lastId,
        currency: 'IQD',
        name: 'Watch',
        price: 80_000,
        description: '',
        optionName: '',
        searchWords: '',
        categoryId: null,
        kind: 'public',
        barcode: '',
        colors: [color('')],
        values: [] as Value[],
    };
}

function send(method: string, path: string, body?: unknown, user = main) {
    return sendJson(user, method, `/api/main/products${path}`, body);
}

async function add(change: Partial<ReturnType<typeof newProduct>> = {}) {
    const product = { ...newProduct(), ...change };
    expect((await send('POST', '', product)).status).toBe(204);
    return openToEdit(product.id);
}

async function openToEdit(id = lastId) {
    const response = await main.request(`/api/main/products/${String(id)}`);
    expect(response.status).toBe(200);
    return ((await response.json()) as { product: EditedProduct }).product;
}

function sendChange(product: EditedProduct, change: object = {}) {
    const barcodes = product.variants.map(({ id, barcode }) => ({ variantId: id, barcode: barcode ?? '' }));
    const texts = {
        description: product.description ?? '',
        optionName: product.optionName ?? '',
        searchWords: product.searchWords ?? '',
        colors: product.colors.map((sent) => ({ ...sent, name: sent.name ?? '' })),
    };
    return send('PUT', `/${String(product.id)}`, { ...product, ...texts, barcodes, hidePieces: false, ...change });
}

async function change(product: EditedProduct, changed: object = {}) {
    const response = await sendChange(product, changed);
    expect(response.status, await response.text()).toBe(204);
    return openToEdit(product.id);
}

async function liveVariants(id = lastId) {
    const rows = await database.db
        .select({ id: variants.id, color: colors.name, value: optionValues.name })
        .from(variants)
        .innerJoin(colors, eq(colors.id, variants.colorId))
        .leftJoin(optionValues, eq(optionValues.id, variants.valueId))
        .where(and(eq(colors.productId, id), isNull(variants.deletedAt)));
    return Object.fromEntries(rows.map((row) => [`${row.color ?? '-'} ${row.value ?? '-'}`, row.id]));
}

function mark<T extends { name: string | null; deleted: boolean }>(
    options: T[],
    name: string | null,
    deleted: boolean,
    newName = name,
) {
    return options.map((option) => (option.name === name ? { ...option, deleted, name: newName } : option));
}

async function addWithHalfDeleted(deletedColor = 'Red', deletedValue = '45') {
    const product = await add({
        optionName: 'Size',
        colors: [color('Black'), color('Red')],
        values: [value('41'), value('45')],
    });
    const before = await liveVariants();
    const less = await change(product, {
        colors: mark(product.colors, deletedColor, true),
        values: mark(product.values, deletedValue, true),
    });
    return { before, less };
}

function nameAllRed45(product: EditedProduct) {
    return change(product, {
        colors: product.colors.map((c) => ({ ...c, name: 'Red' })),
        values: product.values.map((v) => ({ ...v, name: '45' })),
    });
}

async function read(path: string, user = main) {
    const response = await user.request(path);
    expect(response.status).toBe(200);
    return (await response.json()) as Record<string, unknown>;
}

describe('adding', () => {
    it.each([
        ['a simple product', [''], [], ['- -']],
        ['one with colors', ['Black', 'Red'], [], ['Black -', 'Red -']],
        ['one with values', [''], ['41', '45'], ['- 41', '- 45']],
        ['one with both', ['Black', 'Red'], ['41', '45'], ['Black 41', 'Black 45', 'Red 41', 'Red 45']],
    ])('makes the variants of %s', async (_, colorNames, valueNames, expected) => {
        await add({
            optionName: 'Size',
            colors: colorNames.map((name) => color(name)),
            values: valueNames.map((name) => value(name)),
        });
        expect(Object.keys(await liveVariants()).sort((a, b) => a.localeCompare(b))).toEqual(expected);
    });

    it('keeps every field and leaves empty ones out', async () => {
        const texts = { description: ' Long\nlife ', searchWords: 'clock', barcode: ' ٦٢٩٠-A1 ' };
        expect(await add(texts)).toMatchObject({
            version: 1,
            name: 'Watch',
            price: 80_000,
            description: 'Long\nlife',
            optionName: null,
            searchWords: 'clock',
            colors: [{ name: null, picture: picture() }],
            variants: [{ barcode: '6290-A1' }],
        });
    });

    it('locks the currency', async () => {
        await database.db.update(shopSettings).set({ currencyLocked: false });
        await add();
        expect(await read('/api/main/settings')).toMatchObject({ settings: { currencyLocked: true } });
    });

    it('refuses a price typed in another currency, and saves nothing', async () => {
        await expectProblem(send('POST', '', { ...newProduct(), currency: 'USD' }), 409, 'currency_changed');
        await expectProblem(main.request(`/api/products/${String(lastId)}`), 404, 'not_found');
    });

    it('happens once when the button is pressed twice', async () => {
        const responses = await Promise.all([1, 2].map(() => send('POST', '', newProduct())));
        expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual([204, 409]);
        await expectProblem(send('POST', '', newProduct()), 409, 'product_exists');
        expect(Object.keys(await liveVariants())).toEqual(['- -']);
    });

    it.each([
        ['no name', () => ({ name: ' ' })],
        ['a character the database cannot keep', () => ({ searchWords: 'a\0b' })],
        ['a currency with such a character', () => ({ currency: 'a\0' })],
        ['no picture', () => ({ colors: [{ ...color(''), picture: '' }] })],
        ['a picture of another product', () => ({ colors: [color('', lastId + 1)] })],
        ['a picture outside the products', () => ({ colors: [{ ...color(''), picture: 'shop/0123456789ab' }] })],
        ['no color at all', () => ({ colors: [] })],
        ['several colors and one without a name', () => ({ colors: [color('Red'), color('')] })],
        ['the same color twice', () => ({ colors: [color('Red'), color(' red')] })],
        ['the same value twice', () => ({ optionName: 'Size', values: [value('41'), value('41 ')] })],
        ['values without the name of the option', () => ({ values: [value('41')] })],
        ['an id that was never given', () => ({ id: 999_999, colors: [color('', 999_999)] })],
        ['too many colors', () => ({ colors: Array.from({ length: 21 }, (__, n) => color(String(n))) })],
        ['a negative price', () => ({ price: -1 })],
        ['a price with a fraction', () => ({ price: 1.5 })],
        ['an id that belongs to another color', () => ({ colors: [{ ...color(''), id: 1 }] })],
        ['our own label as a barcode', () => ({ barcode: 'https://shop.example/products/12?v=57' })],
        ['one barcode for several variants', () => ({ barcode: '1', colors: [color('Red'), color('Blue')] })],
    ])('refuses %s', async (_, wrong) => {
        await expectProblem(send('POST', '', { ...newProduct(), ...wrong() }), 400, 'invalid_input');
        await expectProblem(main.request(`/api/products/${String(lastId)}`), 404, 'not_found');
    });
});

describe('variant ids', () => {
    it('stay when a simple product gets its first color, then more', async () => {
        const simple = await add();
        const { '- -': first } = await liveVariants();

        const named = await change(simple, { colors: [{ ...simple.colors[0], name: 'Black' }] });
        expect(await liveVariants()).toEqual({ 'Black -': first });

        await change(named, { colors: [...named.colors, color('Red')] });
        expect(await liveVariants()).toEqual({ 'Black -': first, 'Red -': expect.any(Number) as number });
    });

    it('stay when a simple product gets its first values', async () => {
        const simple = await add();
        const { '- -': first } = await liveVariants();

        await change(simple, { optionName: 'Size', values: [value('41'), value('45')] });
        expect(await liveVariants()).toEqual({ '- 41': first, '- 45': expect.any(Number) as number });
    });

    it('stay for every color, even a deleted one, when the first value is added', async () => {
        const colored = await add({ colors: [color('Black'), color('Red')] });
        const before = await liveVariants();
        const oneLeft = await change(colored, { colors: mark(colored.colors, 'Red', true) });

        const sized = await change(oneLeft, { optionName: 'Size', values: [value('41')] });
        await change(sized, { colors: mark(sized.colors, 'Red', false) });
        expect(await liveVariants()).toEqual({ 'Black 41': before['Black -'], 'Red 41': before['Red -'] });
    });

    it('stay when colors and values are added, renamed and saved again', async () => {
        const product = await add({
            optionName: 'Size',
            colors: [color('Black'), color('Red')],
            values: [value('41')],
        });
        const before = await liveVariants();

        const renamed = await change(product, {
            colors: [...product.colors.map((c) => (c.name === 'Red' ? { ...c, name: 'Rose' } : c)), color('Blue')],
            values: [...product.values, value('45')],
        });
        await change(renamed);
        const after = await liveVariants();
        expect(after).toMatchObject({ 'Black 41': before['Black 41'], 'Rose 41': before['Red 41'] });
        expect(new Set(Object.values(after)).size).toBe(6);
    });

    it.each([
        ['restored', (options: Color[]) => mark(options, 'Red', false)],
        ['added again by name', (options: Color[]) => [...options, color(' red ')]],
    ])('come back when a deleted color is %s', async (_, bringBack) => {
        const product = await add({ colors: [color('Black'), color('Red')] });
        const before = await liveVariants();
        const deleted = await change(product, { colors: mark(product.colors, 'Red', true) });
        expect(await liveVariants()).toEqual({ 'Black -': before['Black -'] });

        const restored = await change(deleted, { colors: bringBack(deleted.colors) });
        expect(Object.values(await liveVariants())).toEqual(Object.values(before));
        expect(restored.colors).toHaveLength(2);
    });

    it.each([
        ['restored', (options: Value[]) => mark(options, '45', false)],
        ['added again by name', (options: Value[]) => [...options, value('45')]],
    ])('come back when a deleted value is %s', async (_, bringBack) => {
        const product = await add({ optionName: 'Size', values: [value('41'), value('45')] });
        const before = await liveVariants();
        const deleted = await change(product, { values: mark(product.values, '45', true) });
        expect(await liveVariants()).toEqual({ '- 41': before['- 41'] });

        const restored = await change(deleted, { values: bringBack(deleted.values) });
        expect(await liveVariants()).toEqual(before);
        expect(restored.values).toHaveLength(2);
    });

    it('leave a variant to sell when the last value is deleted, and come back with it', async () => {
        const product = await add({ optionName: 'Size', values: [value('41')] });
        const before = await liveVariants();
        const plain = await change(product, { values: mark(product.values, '41', true) });
        const { '- -': withoutValue } = await liveVariants();
        expect(withoutValue).not.toBe(before['- 41']);

        const sized = await change(plain, { values: mark(plain.values, '41', false) });
        expect(await liveVariants()).toEqual(before);
        await change(sized, { values: mark(sized.values, '41', true) });
        expect(await liveVariants()).toEqual({ '- -': withoutValue });
    });
});

describe('renaming a saved value', () => {
    it('keeps its variant id and barcode', async () => {
        const product = await add({ optionName: 'Size', values: [value('4l')], barcode: 'renamed' });
        const saved = await change(product, { values: mark(product.values, '4l', false, '41') });
        expect(saved.values).toMatchObject([{ id: product.values[0]?.id, name: '41' }]);
        expect(saved.variants).toEqual(product.variants);
    });

    it.each([
        ['an empty name', ' '],
        ['the name of another live value', ' XL '],
    ])('refuses %s', async (_, name) => {
        const product = await add({ optionName: 'Size', values: [value('41'), value('xl')] });
        const renamed = { values: mark(product.values, '41', false, name) };
        await expectProblem(sendChange(product, renamed), 400, 'invalid_input');
        expect(await openToEdit()).toEqual(product);
    });
});

describe('renaming to the name of a deleted one', () => {
    it('keeps both ids, and the deleted one cannot return while the name is used', async () => {
        const { before, less } = await addWithHalfDeleted();
        const renamed = await nameAllRed45(less);
        expect(await liveVariants()).toEqual({ 'Red 45': before['Black 41'] });

        for (const back of [
            { colors: mark(renamed.colors, 'Red', false) },
            { values: mark(renamed.values, '45', false) },
        ]) {
            await expectProblem(sendChange(renamed, back), 400, 'invalid_input');
        }
    });
});

describe('adding a name that two deleted ones have', () => {
    const allDeleted = (product: EditedProduct) => ({
        colors: [...product.colors.map((c) => ({ ...c, deleted: true })), color('Red')],
        values: [...product.values.map((v) => ({ ...v, deleted: true })), value('45')],
    });

    it.each([
        ['Black', '41', 'Red 45'],
        ['Red', '45', 'Black 41'],
    ])('restores the one that was live before the edit, not %s %s', async (oldColor, oldValue, last) => {
        const { before, less } = await addWithHalfDeleted(oldColor, oldValue);
        const renamed = await nameAllRed45(less);
        await change(renamed, allDeleted(renamed));
        expect(await liveVariants()).toEqual({ 'Red 45': before[last] });
    });

    it.each([
        ['Black', '41', 'Red 45'],
        ['Red', '45', 'Black 41'],
    ])('restores the one deleted last, not %s %s', async (oldColor, oldValue, last) => {
        const { before, less } = await addWithHalfDeleted(oldColor, oldValue);
        const renamed = await nameAllRed45(less);
        const none = await change(renamed, {
            colors: [...renamed.colors.map((c) => ({ ...c, deleted: true })), color('Blue')],
            values: renamed.values.map((v) => ({ ...v, deleted: true })),
        });
        await change(none, allDeleted(none));
        expect(await liveVariants()).toEqual({ 'Red 45': before[last] });
    });
});

describe('layers of deleting', () => {
    it('does not bring back a variant that another layer still hides', async () => {
        const { before, less } = await addWithHalfDeleted();
        expect(Object.keys(await liveVariants())).toEqual(['Black 41']);

        const redBack = await change(less, { colors: mark(less.colors, 'Red', false) });
        expect(await liveVariants()).toEqual({ 'Black 41': before['Black 41'], 'Red 41': before['Red 41'] });

        await send('DELETE', `/${String(lastId)}`);
        expect(await liveVariants()).toEqual({});
        await send('POST', `/${String(lastId)}/restore`);
        expect(await liveVariants()).toEqual({ 'Black 41': before['Black 41'], 'Red 41': before['Red 41'] });

        await change(redBack, { values: mark(redBack.values, '45', false) });
        expect(await liveVariants()).toEqual(before);
    });

    it('refuses to delete the only color', async () => {
        const product = await add();
        await expectProblem(
            sendChange(product, { colors: mark(product.colors, null, true).map((c) => ({ ...c, name: '' })) }),
            400,
            'invalid_input',
        );
    });
});

describe('two edits', () => {
    it('saves the first and refuses the second whole', async () => {
        const product = await add();
        const edits = ['Red', 'Blue'].map((name) => ({
            name,
            price: name === 'Red' ? 1000 : 2000,
            colors: [{ ...product.colors[0], name: 'Black' }, color(name)],
        }));
        const responses = await Promise.all(edits.map((edit) => sendChange(product, edit)));
        expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual([204, 409]);

        const won = edits[responses.findIndex(({ ok }) => ok)];
        const saved = await openToEdit();
        expect(saved).toMatchObject({ name: won?.name, price: won?.price });
        expect(saved.colors.map(({ name }) => name)).toEqual(['Black', won?.name]);
        await expectProblem(sendChange(product), 409, 'product_changed');
        expect(await read(`/api/products/${String(lastId)}/history`)).toMatchObject({
            history: [{ kind: 'price', oldPrice: 80_000, newPrice: won?.price }],
        });
    });

    it('changes the category alone, without a line in the history', async () => {
        const texts = { description: 'Long life', searchWords: 'clock', optionName: 'Size' };
        const colorsOf = [color('Black'), { ...color('Rose'), picture: `products/${String(lastId)}/ba9876543210` }];
        await add({ ...texts, colors: colorsOf, values: [value('41'), value('45')] });
        const named = await openToEdit();
        const barcodes = named.variants.map(({ id }) => ({ variantId: id, barcode: `code-${String(id)}` }));
        const product = await change(named, { barcodes });
        const lines = product.variants.map(({ id }) => ({ variantId: id, quantity: 3 }));
        const stockIn = { code: randomUUID(), price: 50_000, note: '', lines };
        expect((await send('POST', `/${String(lastId)}/stock`, stockIn)).status).toBe(204);
        const readAll = async () => [
            await read(`/api/products/${String(lastId)}`),
            await read(`/api/products/${String(lastId)}/history`),
        ];
        const before = await readAll();

        const category = { name: 'Watches', picture: null, parentId: null };
        const added = await sendJson(main, 'POST', '/api/main/categories', category);
        const { id: categoryId } = (await added.json()) as { id: number };
        expect(await change(product, { categoryId })).toEqual({ ...product, version: product.version + 1, categoryId });
        expect(await readAll()).toEqual(before);
        await expectProblem(sendChange(product, { categoryId: null }), 409, 'product_changed');
        const current = await openToEdit();
        await expectProblem(sendChange(current, { categoryId: undefined }), 400, 'invalid_input');
        expect(await change(current, { categoryId: null })).toMatchObject({ categoryId: null });
    });

    it('waits for an order that holds the variants, and takes locks that do not stop new entries', async () => {
        const product = await add();
        let finished = false;
        const waiting = await database.db.transaction(async (tx) => {
            await tx
                .select()
                .from(variants)
                .where(eq(variants.id, product.variants[0]?.id ?? 0))
                .for('update');
            const saving = sendChange(product, { name: 'Later' }).finally(() => {
                finished = true;
            });
            await new Promise((resolve) => setTimeout(resolve, 200));
            expect(finished).toBe(false);
            await tx.select().from(products).where(eq(products.id, lastId)).for('key share');
            return { saving };
        });
        expect((await waiting.saving).status).toBe(204);
    });

    it.each([
        ['leaves a color out', (product: EditedProduct) => ({ colors: product.colors.slice(1) })],
        [
            'names a color of another product',
            (product: EditedProduct) => ({ colors: product.colors.map((c) => ({ ...c, id: 1 })) }),
        ],
        ['names a variant of another product', () => ({ barcodes: [{ variantId: 1, barcode: '5' }] })],
    ])('refuses an edit that %s', async (_, wrong) => {
        const product = await add({ colors: [color('Black'), color('Red')] });
        await expectProblem(sendChange(product, wrong(product)), 400, 'invalid_input');
        expect(await openToEdit()).toEqual(product);
    });
});

describe('barcode', () => {
    it('is refused when another product uses it, even when both are saved together', async () => {
        await add({ barcode: 'one' });
        lastId += 1;
        await expectProblem(send('POST', '', { ...newProduct(), barcode: 'one' }), 409, 'barcode_used');

        const second = await add();
        lastId += 1;
        const third = await add();
        const responses = await Promise.all(
            [second, third].map((product) =>
                sendChange(product, { barcodes: [{ variantId: product.variants[0]?.id, barcode: 'two' }] }),
            ),
        );
        expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual([204, 409]);
    });

    it('is refused when two products swap theirs at the same moment', async () => {
        const first = await add({ barcode: 'x' });
        lastId += 1;
        const second = await add({ barcode: 'y' });
        const swap = (product: EditedProduct, barcode: string) =>
            sendChange(product, { barcodes: [{ variantId: product.variants[0]?.id, barcode }] });
        const responses = await Promise.all([swap(first, 'y'), swap(second, 'x')]);
        const refused = responses.filter(({ status }) => status !== 204);
        expect(refused.length).toBeGreaterThan(0);
        for (const response of refused) await expectProblem(response, 409, 'barcode_used');
    });

    it('can move between two variants in one edit', async () => {
        const product = await add({ colors: [color('Black'), color('Red')] });
        const [first, second] = product.variants.map(({ id }) => id);
        const swap = (a: string, b: string) => ({
            barcodes: [
                { variantId: first, barcode: a },
                { variantId: second, barcode: b },
            ],
        });
        const saved = await change(await change(product, swap('left', 'right')), swap('right', 'left'));
        expect(saved.variants.map(({ barcode }) => barcode)).toEqual(['right', 'left']);
        await expectProblem(sendChange(saved, swap('same', 'same')), 409, 'barcode_used');
    });

    it('is free after its color is deleted, and must change before the color returns', async () => {
        const product = await add({ colors: [color('Black'), color('Red')] });
        const red = product.variants[1]?.id;
        const named = await change(product, { barcodes: [{ variantId: red, barcode: 'free' }] });
        const deleted = await change(named, { colors: mark(named.colors, 'Red', true) });
        lastId += 1;
        await add({ barcode: 'free' });

        const back = { colors: mark(deleted.colors, 'Red', false) };
        await expectProblem(sendChange(deleted, back), 409, 'barcode_used');
        const restored = await change(deleted, { ...back, barcodes: [{ variantId: red, barcode: 'other' }] });
        expect(restored.variants[1]).toMatchObject({ id: red, barcode: 'other' });
    });

    it('stays when the first value is added without sending it', async () => {
        const product = await add({ barcode: 'kept' });
        const sized = await change(product, { optionName: 'Size', values: [value('41')], barcodes: [] });
        const valueId = sized.values[0]?.id;
        expect(sized.variants).toEqual([{ ...product.variants[0], valueId, barcode: 'kept' }]);
    });

    it('stops a deleted product from returning while another uses it', async () => {
        const id = lastId;
        await add({ barcode: 'again' });
        await send('DELETE', `/${String(id)}`);
        lastId += 1;
        const other = await add({ barcode: 'again' });
        await expectProblem(send('POST', `/${String(id)}/restore`), 409, 'barcode_used');
        expect((await read(`/api/products/${String(id)}`)).product).toMatchObject({ deleted: true });

        await change(other, { barcodes: [{ variantId: other.variants[0]?.id, barcode: '' }] });
        expect((await send('POST', `/${String(id)}/restore`)).status).toBe(204);
    });
});

describe('price history', () => {
    it('writes only a real change, with who made it', async () => {
        await database.db.update(users).set({ name: 'Sara' }).where(eq(users.id, main.id));
        const product = await add();
        const renamed = await change(product, { name: 'Clock' });
        const cheaper = await change(renamed, { price: 70_000 });
        await change(cheaper, { price: 90_000 });

        expect(await read(`/api/products/${String(lastId)}/history`, sales)).toMatchObject({
            history: [
                { oldPrice: 70_000, newPrice: 90_000, by: 'Sara' },
                { oldPrice: 80_000, newPrice: 70_000, by: 'Sara' },
            ],
        });
    });
});

describe('lists', () => {
    it('shows the newest first with the first live picture', async () => {
        const product = await add({
            colors: [color('Black'), { ...color('Red'), picture: `products/${String(lastId)}/aaaaaaaaaaaa` }],
        });
        const list = async () => (await read('/api/products', sales)).products as unknown[];
        expect((await list())[0]).toEqual({
            id: lastId,
            name: 'Watch',
            price: 80_000,
            kind: 'public',
            picture: picture(),
            left: 0,
        });

        await change(product, { colors: mark(product.colors, 'Black', true) });
        expect((await list())[0]).toMatchObject({ picture: `products/${String(lastId)}/aaaaaaaaaaaa` });
    });

    it('moves a deleted product to the list of the main role, with who deleted it', async () => {
        await add();
        expect((await send('DELETE', `/${String(lastId)}`)).status).toBe(204);
        const ids = async (path: string) => ((await read(path)).products as { id: number }[]).map(({ id }) => id);
        expect(await ids('/api/products')).not.toContain(lastId);
        const { products: deleted } = await read('/api/main/products/deleted');
        expect((deleted as unknown[])[0]).toMatchObject({
            id: lastId,
            deletedBy: 'Sara',
            deletedAt: expect.any(String) as string,
        });
        await expectProblem(main.request(`/api/main/products/${String(lastId)}`), 404, 'not_found');

        await send('POST', `/${String(lastId)}/restore`);
        expect(await ids('/api/products')).toContain(lastId);
        expect(await ids('/api/main/products/deleted')).not.toContain(lastId);
    });

    it('gives one page of rows, then the rest, while a product is added between them', async () => {
        const ids = Array.from({ length: 60 }, (_, index) => lastId + index);
        await database.db.insert(products).values(ids.map((id) => ({ id, name: 'Watch', price: 1 })));
        lastId += 60;
        const page = async (query = '') => (await read(`/api/products${query}`)).products as { id: number }[];
        const first = await page();
        expect(first).toHaveLength(pageSize);

        await add();
        const pages = [first];
        while (pages.at(-1)?.length === pageSize) {
            pages.push(await page(`?before=${String(pages.at(-1)?.at(-1)?.id)}`));
        }
        const everyLive = await database.db.select().from(products).where(isNull(products.deletedAt));
        expect(pages.flat().map(({ id }) => id)).toEqual(
            everyLive
                .map(({ id }) => id)
                .filter((id) => id !== lastId)
                .sort((a, b) => b - a),
        );
    });
});

describe('sales', () => {
    it('reads a product and nothing of the main role', async () => {
        await add({ searchWords: 'secret', barcode: 'sales' });
        const { product } = await read(`/api/products/${String(lastId)}`, sales);
        expect(Object.keys(product as object)).toEqual([
            'id',
            'name',
            'price',
            'kind',
            'deleted',
            'colors',
            'values',
            'variants',
            'left',
        ]);
    });

    it('does not see a deleted product', async () => {
        await add();
        await send('DELETE', `/${String(lastId)}`);
        await expectProblem(sales.request(`/api/products/${String(lastId)}`), 404, 'not_found');
    });

    it.each([
        ['GET', '/deleted'],
        ['GET', '/1'],
        ['POST', ''],
        ['PUT', '/1'],
        ['DELETE', '/1'],
        ['POST', '/1/restore'],
        ['POST', '/pictures'],
    ])('gets 404 for %s %s', async (method, path) => {
        const response = await sales.request(`/api/main/products${path}`, { method });
        await expectProblem(response, 404, 'not_found');
    });
});

it.each(['999999', 'new', '0', '99999999999'])('has no product %s', async (id) => {
    const response = await main.request(`/api/products/${id}`);
    expect(response.ok).toBe(false);
    expect(response.status).toBeLessThan(500);
});
