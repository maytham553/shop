import { sameName, type NewProduct, type ProductChanges } from '@shop/contracts';
import { and, asc, desc, eq, inArray, isNull, sql, type AnyColumn } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { databaseProblem } from '../../db/problem.ts';
import { AppError } from '../../errors.ts';
import { savePicture } from '../../pictures/pictures.ts';
import type { Storage } from '../../pictures/storage.ts';
import { quantitiesOf } from '../inventory/index.ts';
import { lockCurrency } from '../settings/index.ts';
import { isGoods } from './catalog.ts';
import { lockCategory, lockProduct, lockVariantsOf, ofProduct } from './locks.ts';
import { colors, optionValues, priceChanges, productIds, products, variants } from './schema.ts';

type Color = ProductChanges['colors'][number];
type Value = ProductChanges['values'][number];
type Barcode = ProductChanges['barcodes'][number];

export async function addPicture(db: Database, storage: Storage, file: Buffer, productId?: number) {
    const id = productId ?? (await reserveProductId(db));
    return { productId: id, picture: await savePicture(storage, `products/${String(id)}`, file) };
}

export async function reserveProductId(db: Database) {
    const { rows } = await db.execute<{ id: string }>(sql`select nextval(${productIds.seqName}) as id`);
    return Number(rows[0]?.id);
}

async function isReserved(tx: Database, id: number) {
    const { rows } = await tx.execute<{ reserved: boolean }>(
        sql`select is_called and last_value >= ${id} as reserved from ${sql.identifier(productIds.seqName ?? '')}`,
    );
    return rows[0]?.reserved === true;
}

export async function addProduct(db: Database, product: NewProduct) {
    const { id, currency, barcode, colors: newColors, values, ...details } = product;
    await saveTogether(db, async (tx) => {
        if (!(await isReserved(tx, id))) throw new AppError('invalid_input');
        if (!(await lockCategory(tx, details.categoryId))) throw new AppError('category_changed');
        const added = await tx
            .insert(products)
            .values({ id, ...details })
            .onConflictDoNothing()
            .returning();
        if (added.length === 0) throw new AppError('product_exists');
        await lockCurrency(tx, currency);
        await saveColors(tx, id, newColors);
        await saveValues(tx, id, values);
        await matchVariants(tx, id);
        if (barcode) {
            const [variant, ...others] = await lockVariantsOf(tx, id);
            if (!variant || others.length > 0) throw new AppError('invalid_input');
            await writeBarcodes(tx, [{ variantId: variant.id, barcode }]);
        }
    });
}

export async function changeProduct(db: Database, id: number, changes: ProductChanges, userId: number) {
    const { version, barcodes, hidePieces, colors: changedColors, values, ...details } = changes;
    await saveTogether(db, async (tx) => {
        const categoryExists = await lockCategory(tx, details.categoryId);
        const product = await lockProduct(tx, id);
        if (product.deletedAt || !isGoods(product)) throw new AppError('not_found');
        if (product.version !== version) throw new AppError('product_changed');
        if (!categoryExists) throw new AppError('category_changed');
        const known = await lockVariantsOf(tx, id);

        await tx
            .update(products)
            .set({ ...details, version: version + 1 })
            .where(eq(products.id, id));
        if (details.price !== product.price) {
            await tx
                .insert(priceChanges)
                .values({ productId: id, oldPrice: product.price, newPrice: details.price, userId });
        }
        await saveColors(tx, id, changedColors);
        await saveValues(tx, id, values);

        const changed = findChangedBarcodes(known, barcodes);
        await writeBarcodes(
            tx,
            changed.map(({ variantId }) => ({ variantId, barcode: null })),
        );
        const hidden = await matchVariants(tx, id);
        if (!hidePieces && (await haveStock(tx, hidden))) throw new AppError('pieces_hidden');
        await writeBarcodes(
            tx,
            changed.filter(({ barcode }) => barcode),
        );
    });
}

export async function deleteProduct(db: Database, id: number, userId: number) {
    await markProduct(db, id, { deletedAt: new Date(), deletedBy: userId });
}

export async function restoreProduct(db: Database, id: number) {
    await markProduct(db, id, { deletedAt: null, deletedBy: null });
}

async function markProduct(db: Database, id: number, mark: { deletedAt: Date | null; deletedBy: number | null }) {
    await saveTogether(db, async (tx) => {
        await lockProduct(tx, id);
        await tx.update(products).set(mark).where(eq(products.id, id));
        await matchVariants(tx, id);
    });
}

async function saveTogether(db: Database, work: (tx: Database) => Promise<void>) {
    try {
        await db.transaction(work);
    } catch (error) {
        const { constraint, code } = databaseProblem(error);
        const crossedBarcodes = code === '40P01';
        if (constraint === 'variants_live_barcode' || crossedBarcodes) throw new AppError('barcode_used');
        throw error;
    }
}

function deletedAt(column: AnyColumn, deleted: boolean) {
    return deleted ? sql`coalesce(${column}, now())` : null;
}

function checkAllSent(known: { id: number }[], sent: (Color | Value)[]) {
    const ids = sent.flatMap(({ id }) => id ?? []);
    if (ids.length !== known.length || known.some(({ id }) => !ids.includes(id))) throw new AppError('invalid_input');
}

function reuseDeletedNames<T extends Color | Value>(lastDeletedFirst: { id: number }[], sent: T[]) {
    const added = sent.filter(({ id }) => id === undefined);
    const deleted = sent.filter((option) => option.deleted);
    const placed = added.map((option) => ({
        ...option,
        id: lastDeletedFirst.find((known) =>
            deleted.some(({ id, name }) => id === known.id && sameName(name, option.name)),
        )?.id,
    }));
    return [...sent.filter(({ id }) => id !== undefined && !placed.some((option) => option.id === id)), ...placed];
}

async function saveColors(tx: Database, productId: number, sent: Color[]) {
    const folder = `products/${String(productId)}/`;
    if (sent.some(({ picture }) => !picture.startsWith(folder))) throw new AppError('invalid_input');

    const known = await tx.select().from(colors).where(eq(colors.productId, productId)).orderBy(desc(colors.deletedAt));
    checkAllSent(known, sent);
    for (const { id, name, picture, deleted } of reuseDeletedNames(known, sent)) {
        const color = { productId, name, picture, deletedAt: deletedAt(colors.deletedAt, deleted) };
        if (id === undefined) await tx.insert(colors).values({ productId, name, picture });
        else await tx.update(colors).set(color).where(eq(colors.id, id));
    }
}

async function saveValues(tx: Database, productId: number, sent: Value[]) {
    const known = await tx
        .select()
        .from(optionValues)
        .where(eq(optionValues.productId, productId))
        .orderBy(desc(optionValues.deletedAt));
    checkAllSent(known, sent);
    const values = reuseDeletedNames(known, sent);
    let hadValues =
        known.some((value) => !value.deletedAt) || values.some(({ id, deleted }) => id !== undefined && !deleted);
    for (const { id, name, deleted } of values) {
        if (id === undefined) {
            const [added] = await tx.insert(optionValues).values({ productId, name }).returning();
            if (!hadValues) {
                await tx
                    .update(variants)
                    .set({ valueId: added?.id })
                    .where(and(ofProduct(tx, productId), isNull(variants.valueId)));
            }
            hadValues = true;
        } else {
            await tx
                .update(optionValues)
                .set({ name, deletedAt: deletedAt(optionValues.deletedAt, deleted) })
                .where(eq(optionValues.id, id));
        }
    }
}

export async function matchVariants(tx: Database, productId: number) {
    const pair = ({ colorId, valueId }: { colorId: number; valueId: number | null }) =>
        `${String(colorId)} ${String(valueId)}`;
    const wanted = await tx
        .select({ colorId: colors.id, valueId: optionValues.id })
        .from(products)
        .innerJoin(colors, and(eq(colors.productId, products.id), isNull(colors.deletedAt)))
        .leftJoin(optionValues, and(eq(optionValues.productId, products.id), isNull(optionValues.deletedAt)))
        .where(and(eq(products.id, productId), isNull(products.deletedAt)))
        .orderBy(asc(colors.id), asc(optionValues.id));
    const known = await lockVariantsOf(tx, productId);

    const wantedPairs = new Set(wanted.map(pair));
    const knownPairs = new Set(known.map(pair));
    const missing = wanted.filter((variant) => !knownPairs.has(pair(variant)));
    const restored = known.filter((variant) => variant.deletedAt && wantedPairs.has(pair(variant)));
    const hidden = known.filter((variant) => !variant.deletedAt && !wantedPairs.has(pair(variant)));

    if (missing.length > 0) await tx.insert(variants).values(missing);
    await markVariants(tx, hidden, new Date());
    await markVariants(tx, restored, null);
    return hidden;
}

async function haveStock(tx: Database, marked: { id: number }[]) {
    const quantities = await quantitiesOf(
        tx,
        marked.map(({ id }) => id),
    );
    return [...quantities.values()].some((quantity) => quantity > 0);
}

async function markVariants(tx: Database, marked: { id: number }[], at: Date | null) {
    const ids = marked.map(({ id }) => id);
    await tx.update(variants).set({ deletedAt: at }).where(inArray(variants.id, ids));
}

function findChangedBarcodes(known: { id: number; barcode: string | null }[], sent: Barcode[]) {
    return sent.filter(({ variantId, barcode }) => {
        const variant = known.find(({ id }) => id === variantId);
        if (!variant) throw new AppError('invalid_input');
        return variant.barcode !== barcode;
    });
}

async function writeBarcodes(tx: Database, barcodes: Barcode[]) {
    for (const { variantId, barcode } of barcodes) {
        await tx.update(variants).set({ barcode }).where(eq(variants.id, variantId));
    }
}
