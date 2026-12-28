import { productLimits } from '@shop/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, sendJson, signInAs } from './test-app.ts';

interface Found {
    id: number;
    name: string;
    picture: string;
    left: number;
    wholesale?: number | null;
    variant?: { id: number; label: string };
}

const shelf: [name: string, searchWords?: string][] = [
    ['ساعة ذكية', 'ساعات، سمارت ووتش'],
    ['سماعة رأس لاسلكية', 'سماعات، هيدفون'],
    ['سمّاعة أذن لاسلكيّة'],
    ['شاحن سريع 65W'],
    ['شاحن سيارة ٢٠ واط'],
    ['كيبل USB-C'],
    ['ماوس لاسلكي'],
    ['هاتف ذكي 256GB'],
    ['ألبوم صور'],
    ['خاتم ألماس'],
    ['آلة حاسبة'],
    ['شاشة ال جي'],
    ['باور بانك 20000mAh'],
    ['حقيبة لابتوب للسفر'],
    ['مستشفى ألعاب'],
    ['Apple AirPods Pro'],
];

let database: Awaited<ReturnType<typeof startDatabase>>;
let main: Awaited<ReturnType<typeof signInAs>>;
let sales: typeof main;
let lastId = 0;

beforeAll(async () => {
    database = await startDatabase();
    await openShop(database.db);
    const app = createTestApp(database);
    main = await signInAs(app, database.db, 'main');
    sales = await signInAs(app, database.db, 'sales');
    for (const [name, searchWords = ''] of shelf) await add({ name, searchWords });
});
afterAll(() => database.stop());

function color(name: string, picture: string) {
    return { name, picture: `products/${String(lastId)}/${picture}`, deleted: false };
}

async function add(product: { name: string; [field: string]: unknown }) {
    lastId += 1;
    const plain = { description: '', optionName: '', searchWords: '', barcode: '', values: [] };
    const colors = [color('', '0123456789ab')];
    const sent = { ...plain, id: lastId, currency: 'IQD', price: 1000, colors, ...product };
    expect((await sendJson(main, 'POST', '/api/main/products', sent)).status).toBe(204);
    return lastId;
}

async function search(typed: string, user = sales) {
    const response = await user.request(`/api/products/search?q=${encodeURIComponent(typed)}`);
    expect(response.status, typed).toBe(200);
    return ((await response.json()) as { products: Found[] }).products;
}

async function names(typed: string) {
    return (await search(typed)).map(({ name }) => name);
}

async function variantsOf(id: number) {
    const response = await main.request(`/api/products/${String(id)}`);
    return ((await response.json()) as { product: { variants: { id: number; label: string }[] } }).product.variants;
}

describe('finds a name written differently', () => {
    const headphones = ['سمّاعة أذن لاسلكيّة', 'سماعة رأس لاسلكية'];
    it.each([
        ['سماعه', headphones],
        ['السماعة', headphones],
        ['سَمَّاعَة', headphones],
        ['سمـــاعة', headphones],
        ['راس', ['سماعة رأس لاسلكية']],
        ['ساعة', ['ساعة ذكية']],
        ['الساعه الذكيه', ['ساعة ذكية']],
        ['ساعات', ['ساعة ذكية']],
        ['سماعات', ['سماعة رأس لاسلكية']],
        ['ووتش ساعة', ['ساعة ذكية']],
        ['کیبل', ['كيبل USB-C']],
        ['كيبل usb', ['كيبل USB-C']],
        ['usb-c', ['كيبل USB-C']],
        ['شاحن 65', ['شاحن سريع 65W']],
        ['65 w شاحن', ['شاحن سريع 65W']],
        ['٦٥', ['شاحن سريع 65W']],
        ['شاحن 20', ['شاحن سيارة ٢٠ واط']],
        ['256 gb', ['هاتف ذكي 256GB']],
        ['ﻫﺎﺗﻒ', ['هاتف ذكي 256GB']],
        ['مستشفي العاب', ['مستشفى ألعاب']],
        ['سفر', ['حقيبة لابتوب للسفر']],
        ['الماس', ['خاتم ألماس']],
        ['ماس', ['خاتم ألماس']],
        ['ال', ['شاشة ال جي']],
        ['ساعة%', ['ساعة ذكية']],
        ['البوم', ['ألبوم صور']],
        ['آله حاسبه', ['آلة حاسبة']],
        ['ال جي', ['شاشة ال جي']],
        ['الجي', ['شاشة ال جي']],
        ['باوربانك', ['باور بانك 20000mAh']],
        ['air pods', ['Apple AirPods Pro']],
        ['AIRPODS', ['Apple AirPods Pro']],
    ])('%s', async (typed, found) => {
        expect(await names(typed)).toEqual(found);
    });
});

describe('forgives a small mistake', () => {
    it.each([
        ['شاخن', 'شاحن سريع 65W'],
        ['شاخن 65', 'شاحن سريع 65W'],
        ['كابل', 'كيبل USB-C'],
        ['سماغة', 'سماعة رأس لاسلكية'],
        ['لبتوب', 'حقيبة لابتوب للسفر'],
        ['aple', 'Apple AirPods Pro'],
    ])('%s', async (typed, found) => {
        expect(await names(typed)).toContain(found);
    });

    it.each(['طابعة', 'تلفزيون', 'ثلاجة', 'شاحن 45', 'شاحن طابعة', '20001', '%', '_', "'"])(
        'but finds nothing for %s',
        async (typed) => {
            expect(await names(typed)).toEqual([]);
        },
    );
});

it('puts exact matches before partial ones, and similar ones last', async () => {
    expect(await names('لاسلكية')).toEqual(['سمّاعة أذن لاسلكيّة', 'سماعة رأس لاسلكية', 'ماوس لاسلكي']);
    await add({ name: 'Zebra' });
    await add({ name: 'Zebrafish' });
    await add({ name: 'Cover', searchWords: 'zebra' });
    expect(await names('zebra')).toEqual(['Zebra', 'Cover', 'Zebrafish']);
});

it('refuses a text it cannot search', async () => {
    for (const typed of ['', '%20%20', 'a%00b', 'a'.repeat(productLimits.search + 1)]) {
        await expectProblem(sales.request(`/api/products/search?q=${typed}`), 400, 'invalid_input');
    }
    expect(await names('ab '.repeat(66))).toEqual([]);
});

it('answers with the best 50', async () => {
    for (let count = 0; count < 51; count += 1) await add({ name: `Sticker ${String(count)}` });
    expect(await names('sticker')).toHaveLength(50);
    expect(await names('sticker 7')).toEqual(['Sticker 7']);
});

it('follows a changed name, and hides a deleted product', async () => {
    const id = await add({ name: 'Lamp', barcode: '777' });
    const [variant] = await variantsOf(id);
    const link = `https://shop.example/products/${String(id)}?v=${String(variant?.id)}`;
    expect(await names(link)).toEqual(['Lamp']);

    const path = `/api/main/products/${String(id)}`;
    const { product } = (await (await main.request(path)).json()) as { product: Record<string, unknown> };
    const texts = { description: '', optionName: '', searchWords: '', barcodes: [], hidePieces: false };
    const colors = (product.colors as object[]).map((sent) => ({ ...sent, name: '' }));
    const renamed = { ...product, ...texts, colors, name: 'Torch' };
    expect((await sendJson(main, 'PUT', path, renamed)).status).toBe(204);
    expect(await names('lamp')).toEqual([]);
    expect(await names('torch')).toEqual(['Torch']);

    expect((await sendJson(main, 'DELETE', path)).status).toBe(204);
    for (const typed of ['torch', '777', link]) expect(await names(typed)).toEqual([]);
});

describe('a code from a reader', () => {
    let id: number;
    let red: { id: number; label: string };

    beforeAll(async () => {
        const colors = [color('Black', 'aaaaaaaaaaaa'), color('Red', 'bbbbbbbbbbbb')].map((sent) => ({
            ...sent,
            picture: sent.picture.replace(/\d+/, String(lastId + 1)),
        }));
        id = await add({ name: 'Shirt', colors });
        const [black, second] = await variantsOf(id);
        if (!black || !second) throw new Error('The shirt has two colors');
        red = second;
        const stock = {
            code: crypto.randomUUID(),
            price: 700,
            note: '',
            lines: [
                { variantId: black.id, quantity: 4 },
                { variantId: red.id, quantity: 3 },
            ],
        };
        expect((await sendJson(main, 'POST', `/api/main/products/${String(id)}/stock`, stock)).status).toBe(204);
    });

    it('finds the exact variant by the label link, also on an Arabic keyboard', async () => {
        const [product, variant] = [String(id), String(red.id)];
        for (const typed of [
            `https://shop.example/products/${product}?v=${variant}`,
            `اففحس:ظظساخحزثءشةحمثظحقخيعؤفسظ${product}؟ر=${variant}`,
            `اففحس://ساخح.ثطشوحمث/حقخيعذفس/${product}؟د=${variant}`,
        ]) {
            expect(await search(typed)).toEqual([
                {
                    id,
                    name: 'Shirt',
                    price: 1000,
                    picture: `products/${product}/bbbbbbbbbbbb`,
                    left: 3,
                    variant: { id: red.id, label: 'Red' },
                },
            ]);
        }
        expect(await names(`https://shop.example/products/1?v=${variant}`)).toEqual([]);
        expect(await names(`https://shop.example/products/${product}?v=99999999999`)).toEqual([]);
    });

    it('finds a box barcode, and keeps what matches it as a word', async () => {
        const boxed = await add({ name: 'Boxed', barcode: '4096' });
        await add({ name: 'Memory 4096' });
        const [found, ...others] = await search('٤٠٩٦');
        expect(found).toMatchObject({ id: boxed, variant: { label: '' } });
        expect(others.map(({ name }) => name)).toEqual(['Memory 4096']);
        expect(others[0]).not.toHaveProperty('variant');
    });

    it('shows the wholesale price to the main role only', async () => {
        expect(await search('shirt', main)).toMatchObject([{ left: 7, wholesale: 700 }]);
        const [product] = await search('shirt');
        expect(product).toEqual({
            id,
            name: 'Shirt',
            price: 1000,
            picture: `products/${String(id)}/aaaaaaaaaaaa`,
            left: 7,
        });
    });
});
