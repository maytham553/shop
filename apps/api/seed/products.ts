import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import type { Database } from '../src/db/index.ts';
import { getProduct } from '../src/modules/catalog/catalog.ts';
import { addCategory } from '../src/modules/catalog/categories.ts';
import { addPicture, addProduct } from '../src/modules/catalog/editing.ts';
import { listHistory } from '../src/modules/catalog/history.ts';
import { products } from '../src/modules/catalog/schema.ts';
import { addService } from '../src/modules/catalog/services.ts';
import { addProductStock } from '../src/modules/catalog/stock.ts';
import { correctWholesale } from '../src/modules/inventory/index.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import type { Storage } from '../src/pictures/storage.ts';

const audio = 'صوتيات';
const watches = 'ساعات';
const power = 'شواحن وكيابل';

const samples = [
    {
        category: power,
        name: 'شاحن سريع 65W',
        price: 18_000,
        barcode: '6290000000016',
        colors: [{ name: '', drawing: 'charger-white' }],
        stock: [{ price: 11_000, pieces: [3] }],
    },
    {
        category: 'سماعات',
        name: 'سماعة رأس لاسلكية',
        price: 45_000,
        colors: [
            { name: 'أسود', drawing: 'headphones-black' },
            { name: 'أبيض', drawing: 'headphones-white' },
            { name: 'أزرق', drawing: 'headphones-blue' },
        ],
        stock: [{ price: 30_000, pieces: [4, 0, 6] }],
    },
    {
        category: power,
        name: 'كيبل USB-C',
        price: 5_000,
        optionName: 'الطول',
        colors: [{ name: '', drawing: 'cable-black' }],
        values: ['1 م', '2 م'],
    },
    {
        category: watches,
        name: 'ساعة ذكية',
        price: 85_000,
        description: 'تقيس النبض وتعدّ الخطوات، وتعرض إشعارات الهاتف.\nالبطارية تكفي يومين تقريباً. مقاومة لرذاذ الماء.',
        optionName: 'المقاس',
        searchWords: 'ساعات، سمارت ووتش',
        colors: [
            { name: 'أسود', drawing: 'watch-black' },
            { name: 'فضي', drawing: 'watch-silver' },
            { name: 'وردي', drawing: 'watch-rose' },
        ],
        values: ['41', '45'],
        stock: [
            { price: 16_000, correctPrice: 61_000, pieces: [5, 2, 2, 0, 0, 1] },
            { price: 63_000, pieces: [0, 0, 0, 5, 3, 0] },
        ],
    },
    {
        category: null,
        kind: 'hidden' as const,
        name: 'شاشة هاتف 6.1 بوصة',
        price: 55_000,
        colors: [{ name: '', drawing: 'phone-silver' }],
        stock: [{ price: 38_000, pieces: [4] }],
    },
];

interface SampleStock {
    price: number;
    correctPrice?: number;
    pieces: number[];
}

export async function addProducts(db: Database, storage: Storage, userId: number) {
    const [existing] = await db.select().from(products).limit(1);
    const [shop] = await db.select().from(shopSettings);
    if (existing || !shop) return false;
    const categoryIds = await addCategories(db);
    for (const { category, colors, values = [], stock = [], ...sample } of samples) {
        const { id, pictures } = await addDrawings(
            db,
            storage,
            colors.map(({ drawing }) => drawing),
        );
        await addProduct(db, {
            description: null,
            optionName: null,
            searchWords: null,
            categoryId: categoryIds.get(category ?? '') ?? null,
            kind: 'public',
            barcode: null,
            ...sample,
            id,
            currency: shop.currency,
            colors: colors.map(({ name }, index) => ({
                name: name || null,
                picture: pictures[index] ?? '',
                deleted: false,
            })),
            values: values.map((name) => ({ name, deleted: false })),
        });
        await addSampleStock(db, id, stock, userId);
    }
    await addService(db, { name: 'أجرة صيانة', currency: shop.currency });
    await addService(db, { name: 'تصوير مستندات', currency: shop.currency });
    return true;
}

async function addCategories(db: Database) {
    const ids = new Map<string, number>();
    for (const { name, above } of [
        { name: audio },
        { name: 'سماعات', above: audio },
        { name: watches },
        { name: power },
    ]) {
        const parentId = ids.get(above ?? '') ?? null;
        const added = await addCategory(db, { name, picture: null, parentId });
        if (added) ids.set(name, added.id);
    }
    return ids;
}

async function addSampleStock(db: Database, productId: number, stock: SampleStock[], userId: number) {
    const { variants } = await getProduct(db, productId, 'main');
    for (const { price, correctPrice, pieces } of stock) {
        const lines = variants.map(({ id }, index) => ({ variantId: id, quantity: pieces[index] ?? 0 }));
        const stockIn = { code: randomUUID(), price, note: null, lines: lines.filter(({ quantity }) => quantity > 0) };
        await addProductStock(db, productId, stockIn, userId);
        const [added] = await listHistory(db, productId, 'main');
        if (added && correctPrice !== undefined) await correctWholesale(db, productId, added.id, correctPrice, userId);
    }
}

async function addDrawings(db: Database, storage: Storage, drawings: string[]) {
    let id: number | undefined;
    const pictures = [];
    for (const drawing of drawings) {
        const added = await addPicture(db, storage, await draw(drawing), id);
        id = added.productId;
        pictures.push(added.picture);
    }
    if (id === undefined) throw new Error('A sample product needs a picture');
    return { id, pictures };
}

async function draw(name: string) {
    const svg = await readFile(new URL(`../../../Design/assets/images/${name}.svg`, import.meta.url));
    sharp.unblock({ operation: ['VipsForeignLoadSvgBuffer'] });
    return sharp(svg).png().toBuffer();
}
