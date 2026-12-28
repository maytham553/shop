import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import type { Database } from '../src/db/index.ts';
import { addPicture, addProduct } from '../src/modules/catalog/editing.ts';
import { products } from '../src/modules/catalog/schema.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import type { Storage } from '../src/pictures/storage.ts';

const samples = [
    {
        name: 'شاحن سريع 65W',
        price: 18_000,
        barcode: '6290000000017',
        colors: [{ name: '', drawing: 'charger-white' }],
    },
    {
        name: 'سماعة رأس لاسلكية',
        price: 45_000,
        colors: [
            { name: 'أسود', drawing: 'headphones-black' },
            { name: 'أبيض', drawing: 'headphones-white' },
            { name: 'أزرق', drawing: 'headphones-blue' },
        ],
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
    },
];

export async function addProducts(db: Database, storage: Storage) {
    const [existing] = await db.select().from(products).limit(1);
    const [shop] = await db.select().from(shopSettings);
    if (existing || !shop) return;
    for (const { colors, values = [], ...sample } of samples) {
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
