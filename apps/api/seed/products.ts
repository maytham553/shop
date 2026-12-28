import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import type { Database } from '../src/db/index.ts';
import { getProduct } from '../src/modules/catalog/catalog.ts';
import { addPicture, addProduct } from '../src/modules/catalog/editing.ts';
import { listHistory } from '../src/modules/catalog/history.ts';
import { products } from '../src/modules/catalog/schema.ts';
import { addProductStock } from '../src/modules/catalog/stock.ts';
import { correctWholesale } from '../src/modules/inventory/index.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import type { Storage } from '../src/pictures/storage.ts';

const samples = [
    {
        name: 'شاحن سريع 65W',
        price: 18_000,
        barcode: '6290000000017',
        colors: [{ name: '', drawing: 'charger-white' }],
        stock: [{ price: 11_000, pieces: [3] }],
    },
    {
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
        name: 'كيبل USB-C',
        price: 5_000,
        optionName: 'الطول',
        colors: [{ name: '', drawing: 'cable-black' }],
        values: ['1 م', '2 م'],
    },
    {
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
    for (const { colors, values = [], stock = [], ...sample } of samples) {
        const { id, pictures } = await addDrawings(
            db,
            storage,
            colors.map(({ drawing }) => drawing),
        );
        await addProduct(db, {
            description: null,
            optionName: null,
            searchWords: null,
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
    return true;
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
