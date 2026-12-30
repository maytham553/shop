import { pageSize, productLimits } from '@shop/contracts';
import { sql } from 'drizzle-orm';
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
    ['پاور بانك 20,000mAh'],
    ['حقيبة لابتوب للسفر'],
    ['مستشفى ألعاب'],
    ['Apple AirPods Pro'],
    ['مكواة الكي'],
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
    const plain = {
        description: '',
        optionName: '',
        searchWords: '',
        categoryId: null,
        kind: 'public',
        barcode: '',
        values: [],
    };
    const colors = [color('', '0123456789ab')];
    const sent = { ...plain, id: lastId, currency: 'IQD', price: 1000, colors, ...product };
    expect((await sendJson(main, 'POST', '/api/main/products', sent)).status).toBe(204);
    return lastId;
}

async function search(typed: string, user = sales, next = '') {
    const response = await user.request(`/api/products/search?q=${encodeURIComponent(typed)}${next}`);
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
        ['سماعات', ['سماعة رأس لاسلكية', 'سمّاعة أذن لاسلكيّة']],
        ['السماعات', ['سماعة رأس لاسلكية', 'سمّاعة أذن لاسلكيّة']],
        ['للسيارة', ['شاحن سيارة ٢٠ واط']],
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
        ['الألماس', ['خاتم ألماس']],
        ['الالعاب', ['مستشفى ألعاب']],
        ['الألبوم', ['ألبوم صور']],
        ['مكواه كي', ['مكواة الكي']],
        ['لاسلكيه السماعه', headphones],
        ['ساعة%', ['ساعة ذكية']],
        ['البوم', ['ألبوم صور']],
        ['آله حاسبه', ['آلة حاسبة']],
        ['الة', ['آلة حاسبة']],
        ['ال جي', ['شاشة ال جي']],
        ['الجي', ['شاشة ال جي']],
        ['باوربانك', ['پاور بانك 20,000mAh']],
        ['باور 20000', ['پاور بانك 20,000mAh']],
        ['20,000', ['پاور بانك 20,000mAh']],
        ['20.000', ['پاور بانك 20,000mAh']],
        ['air pods', ['Apple AirPods Pro']],
        ['AIRPODS', ['Apple AirPods Pro']],
    ])('%s', async (typed, found) => {
        expect(await names(typed)).toEqual(found);
    });
});

it('puts exact matches before partial ones, and similar ones last', async () => {
    expect(await names('لاسلكية')).toEqual(['سمّاعة أذن لاسلكيّة', 'سماعة رأس لاسلكية', 'ماوس لاسلكي']);
    await add({ name: 'Zebra' });
    await add({ name: 'Zebrafish' });
    await add({ name: 'Cover', searchWords: 'zebra' });
    expect(await names('zebra')).toEqual(['Zebra', 'Cover', 'Zebrafish']);
    expect(await names('zebraf')).toEqual(['Zebrafish', 'Cover', 'Zebra']);
});

it('refuses a text it cannot search', async () => {
    for (const typed of ['', '%20%20', 'a%00b', 'a'.repeat(productLimits.search + 1)]) {
        await expectProblem(sales.request(`/api/products/search?q=${typed}`), 400, 'invalid_input');
    }
    expect(await names('ab '.repeat(66))).toEqual([]);
});

it('answers with one page of the best', async () => {
    for (let count = 0; count <= pageSize; count += 1) await add({ name: `Sticker ${String(count)}` });
    expect(await names('sticker')).toHaveLength(pageSize);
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
                    kind: 'public',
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

    it('finds a box that is saved with 13 digits and read with 12, and the other way', async () => {
        const typed = await add({ name: 'Imported', barcode: '036000291452' });
        const scanned = await add({ name: 'Canned', barcode: '0041196910759' });
        for (const code of ['036000291452', '0036000291452']) expect((await search(code))[0]?.id).toBe(typed);
        for (const code of ['041196910759', '0041196910759']) expect((await search(code))[0]?.id).toBe(scanned);
    });

    it('shows the wholesale price to the main role only', async () => {
        expect(await search('shirt', main)).toMatchObject([{ left: 7, wholesale: 700 }]);
        const [product] = await search('shirt');
        expect(product).toEqual({
            id,
            name: 'Shirt',
            price: 1000,
            kind: 'public',
            picture: `products/${String(id)}/aaaaaaaaaaaa`,
            left: 7,
        });
    });
});

describe('in a full shop', () => {
    const stock = [
        'ساعة ذكية',
        'ساعة يد رجالية جلد',
        'ساعة حائط خشب',
        'سماعة رأس لاسلكية',
        'سماعة أذن لاسلكية',
        'سماعة بلوتوث للسيارة',
        'شاحن سريع 65W',
        'شاحن سيارة 20W',
        'شاحن لاسلكي مغناطيسي',
        'كيبل USB-C',
        'كيبل آيفون لايتننغ',
        'كيبل HDMI 2 متر',
        'هاتف ذكي 128GB',
        'هاتف ذكي 256GB',
        'بطارية متنقلة 20000mAh',
        'باور بانك 10000',
        'مكبّر صوت محمول',
        'لوحة مفاتيح لاسلكية',
        'ماوس لاسلكي',
        'ماوس ألعاب',
        'حامل هاتف للسيارة',
        'حامل لابتوب ألمنيوم',
        'كفر آيفون 15',
        'كفر سامسونج S23',
        'لاصق حماية زجاج',
        'حقيبة لابتوب',
        'حقيبة ظهر مدرسية',
        'حقيبة سفر كبيرة',
        'شاشة كمبيوتر 24',
        'شاشة ال جي 27',
        'كاميرا مراقبة',
        'كاميرا ويب',
        'راوتر واي فاي',
        'مقوي شبكة',
        'فلاش ميموري 64GB',
        'هارد خارجي 1TB',
        'يد تحكم بلايستيشن',
        'سماعات ألعاب',
        'إضاءة ليد شريط',
        'مصباح مكتب',
        'مصباح يدوي',
        'مروحة صغيرة USB',
        'مكواة شعر',
        'مجفف شعر',
        'ماكينة حلاقة',
        'فرشاة أسنان كهربائية',
        'ميزان مطبخ رقمي',
        'خلاط يدوي',
        'غلاية ماء كهربائية',
        'ماكينة قهوة',
        'محمصة خبز',
        'قدر ضغط',
        'مقلاة تيفال',
        'طقم سكاكين',
        'طقم ملاعق',
        'صحون زجاجية',
        'أكواب قهوة',
        'ترمس شاي',
        'قنينة ماء رياضية',
        'حذاء رياضي',
        'حذاء جلد رجالي',
        'صندل نسائي',
        'جوارب قطنية',
        'حزام جلد',
        'محفظة رجالية',
        'نظارة شمسية',
        'قبعة صيفية',
        'خاتم ألماس',
        'سوار فضة',
        'قلادة ذهب',
        'ألبوم صور',
        'إطار صورة خشب',
        'عطر رجالي',
        'عطر نسائي',
        'كريم ترطيب',
        'شامبو للشعر',
        'صابون طبيعي',
        'معطر جو',
        'منشفة قطن',
        'بطانية شتوية',
        'وسادة طبية',
        'شرشف سرير',
        'سجادة صلاة',
        'ستارة نافذة',
        'طاولة خشب',
        'كرسي مكتب',
        'رف كتب',
        'دفتر ملاحظات',
        'قلم حبر',
        'ألوان خشبية',
        'مقص ورق',
        'آلة حاسبة',
        'لعبة أطفال',
        'دمية قماش',
        'سيارة تحكم عن بعد',
        'كرة قدم',
        'دراجة هوائية',
        'مضخة هواء',
        'مفك براغي',
        'شريط لاصق',
        'مطرقة حديد',
        'Apple AirPods Pro',
    ];

    beforeAll(async () => {
        for (const name of stock) await add({ name });
    });

    it.each([
        ['شاخن', 'شاحن سريع 65W'],
        ['شحان', 'شاحن سريع 65W'],
        ['شاجن 65', 'شاحن سريع 65W'],
        ['سماغة', 'سماعة رأس لاسلكية'],
        ['سمعة', 'سماعة رأس لاسلكية'],
        ['كابل', 'كيبل USB-C'],
        ['مواس', 'ماوس ألعاب'],
        ['لبتوب', 'حقيبة لابتوب'],
        ['حقبة', 'حقيبة لابتوب'],
        ['بطاربة', 'بطارية متنقلة 20000mAh'],
        ['كامرا', 'كاميرا ويب'],
        ['نضارة', 'نظارة شمسية'],
        ['مصبح', 'مصباح مكتب'],
        ['راوتير', 'راوتر واي فاي'],
        ['مغناظيصي', 'شاحن لاسلكي مغناطيسي'],
        ['الشاخن', 'شاحن سريع 65W'],
        ['aple', 'Apple AirPods Pro'],
    ])('forgives a small mistake: %s', async (typed, found) => {
        expect(await names(typed)).toContain(found);
    });

    it.each([
        'قميص',
        'بنطلون',
        'طابعة',
        'تلفزيون',
        'ثلاجة',
        'غسالة',
        'مكيف',
        'تمر',
        'عسل',
        'جبن',
        'زيت',
        'رز',
        'سكر',
        'لحم',
        'سمك',
        'فستان',
        'عباية',
        'حجاب',
        'كمامة',
        'مسبح',
        'خيمة',
        'بندقية',
        'سلم',
        'باب',
        'مفتاح',
        'قفل',
        'مرآة',
        'فرن',
        'مكنسة',
        'طحين',
        'بيض',
        'حليب',
        'مسمار',
        'شمعة',
        'ورد',
        'جاكيت',
        'ربطة',
        'معجون',
        'مناديل',
        'printer',
        'laptop',
        'samsung',
        'nokia',
        'keyboard',
        'شاحن طابعة',
        'طابعات',
        'ثلاجات',
        'غسالات',
        'مكيفات',
        'عبايات',
        'مكسرات',
        'حلويات',
        'حيوانات',
        'نباتات',
        'بطاقات',
        'معدات',
        'للكلاب',
        'للحديقة',
        'للبنات',
        '20001',
        '%',
        '_',
        "'",
    ])('has nothing for %s', async (typed) => {
        expect(await names(typed)).toEqual([]);
    });

    it.each(['ا', 'ال', 'الس', 'السم', 'السما', 'السماع', 'السماعة'])(
        'keeps the list while السماعة is typed: %s',
        async (typed) => {
            expect((await names(typed)).length).toBeGreaterThan(0);
        },
    );

    it('shows what starts with the letters after an unfinished "ال"', async () => {
        const found = await names('الس');
        expect(found).toContain('سماعة رأس لاسلكية');
        expect(found.every((name) => /(^| )(ال)?س/.test(name))).toBe(true);
    });

    it('finds a name with and without "ال" together', async () => {
        await add({ name: 'علبة الساعة' });
        for (const typed of ['ساعة', 'الساعة']) {
            expect(await names(typed)).toEqual(expect.arrayContaining(['علبة الساعة', 'ساعة ذكية']));
        }
    });

    it('does not take "ال" from "ألوان" to find "ديوان"', async () => {
        await add({ name: 'ديوان شعر' });
        expect(await names('ألوان')).toEqual(['ألوان خشبية']);
    });

    it.each([
        ['تيشيرت', 'تي شيرت رجالي'],
        ['wifi', 'Router Wi-Fi'],
    ])('finds two words typed as one: %s', async (typed, name) => {
        await add({ name });
        expect(await names(typed)).toEqual([name]);
    });

    it('reads "لل" and the ending "ات" as other forms of the word', async () => {
        await add({ name: 'دشداشة رجالية' });
        expect(await names('دشداشات')).toEqual(['دشداشة رجالية']);
        expect(await names('للأطفال')).toEqual(['لعبة أطفال']);
    });

    it.each([
        ['بنات', 'جبنة بيضاء'],
        ['رملات', 'مكسرات مكرملة'],
    ])('does not find a word inside another: %s', async (typed, name) => {
        await add({ name });
        expect(await names(typed)).toEqual([]);
    });

    it('does not cut "ماء" to the start of "ماوس"', async () => {
        expect(await names('ماء')).toEqual(['قنينة ماء رياضية', 'غلاية ماء كهربائية']);
    });

    it('accepts very long words', async () => {
        await add({ name: 'Long', searchWords: 'x'.repeat(400) });
        expect(await names('ﷲ'.repeat(200))).toEqual([]);
    });
});

describe('page by page', () => {
    async function addMany(name: string, count: number) {
        const first = lastId + 1;
        lastId += count;
        await database.db.execute(sql`
            with added as (
                insert into products (id, name, price)
                select id, ${name}, 1000 from generate_series(${first}::int, ${lastId}::int) id returning id
            ), painted as (
                insert into colors (product_id, picture) select id, 'products/1/0123456789ab' from added returning id
            )
            insert into variants (color_id) select id from painted`);
        return Array.from({ length: count }, (_, index) => lastId - index);
    }

    async function pages(typed: string) {
        const lists: number[][] = [];
        let next = '';
        do {
            const list = await search(typed, sales, next);
            lists.push(list.map(({ id }) => id));
            next = `&before=${String(list.at(-1)?.id)}`;
        } while ((lists.at(-1)?.length ?? 0) >= pageSize);
        return lists;
    }

    async function publicPages(typed: string) {
        const lists: number[][] = [];
        let next: number | null = null;
        do {
            const before: string = next === null ? '' : `&before=${String(next)}`;
            const response = await sales.request(`/api/public/products?q=${encodeURIComponent(typed)}${before}`);
            const page = (await response.json()) as { products: Found[]; next: number | null };
            lists.push(page.products.map(({ id }) => id));
            ({ next } = page);
        } while (next !== null);
        return lists;
    }

    async function orderForm(typed: string) {
        const response = await sales.request(`/api/products/variants/search?q=${encodeURIComponent(typed)}`);
        return (await response.json()) as { variants: object[]; hasMore: boolean };
    }

    it('gives every product once when all are equally like the text', async () => {
        const ids = await addMany('Crayon', 120);
        for (const typed of ['crayon', 'crayom']) {
            expect((await pages(typed)).flat(), typed).toEqual(ids);
            expect((await publicPages(typed)).flat(), typed).toEqual(ids);
        }
        const { variants, hasMore } = await orderForm('crayon');
        expect([variants.length, hasMore]).toEqual([pageSize, true]);
    });

    it('keeps the order of the best ones over several pages', async () => {
        const [partial, start, end, exact] = [
            await addMany('Marblestone', 30),
            await addMany('Marble floor', 30),
            await addMany('Floor marble', 30),
            await addMany('Marble', 30),
        ];
        expect((await pages('marble')).flat()).toEqual([...exact, ...start, ...end, ...partial]);
    });

    it('does not search more widely when the exact results end', async () => {
        const exact = await addMany('Pencil', pageSize);
        await addMany('Pencik', 3);
        expect(await pages('pencil')).toEqual([exact, []]);
        expect(await publicPages('pencil')).toEqual([exact]);
        expect(await orderForm('pencil')).toMatchObject({ hasMore: false });
    });

    it.each([pageSize - 1, pageSize, pageSize + 1])(
        'puts a scanned product first and only there, with %i others',
        async (count) => {
            const barcode = String(880_000 + count);
            const older = await addMany(`Ticket ${barcode}`, 20);
            const scanned = await add({ name: `Ticket ${barcode}`, barcode });
            const others = [...(await addMany(`Ticket ${barcode}`, count - 20)), ...older];
            const first = [scanned, ...others.slice(0, pageSize)];
            const rest = others.slice(pageSize);
            expect(await publicPages(barcode)).toEqual(rest.length > 0 ? [first, rest] : [first]);
            expect((await pages(barcode)).flat()).toEqual([scanned, ...others]);
        },
    );

    it('does not search more widely because the only match was scanned', async () => {
        await add({ name: 'Globex', barcode: 'globex' });
        await add({ name: 'Globax' });
        expect(await names('globex')).toEqual(['Globex']);
    });

    it('continues after a deleted product, with a new one in its place', async () => {
        const ids = await addMany('Notebook', pageSize + 10);
        const first = await search('notebook');
        const last = first.at(-1)?.id;
        expect((await sendJson(main, 'DELETE', `/api/main/products/${String(last)}`)).status).toBe(204);
        await add({ name: 'Notebook' });
        const later = await add({ name: 'My notebook' });
        const rest = await search('notebook', sales, `&before=${String(last)}`);
        expect(rest.map(({ id }) => id)).toEqual([...ids.slice(pageSize), later]);
    });

    it('is empty after a product that never existed', async () => {
        expect(await search('notebook', sales, '&before=999999')).toEqual([]);
        await expectProblem(sales.request('/api/products/search?q=a&before=x'), 400, 'invalid_input');
    });
});
