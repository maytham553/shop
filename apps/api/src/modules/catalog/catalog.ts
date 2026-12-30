import { pageSize, type GoodsKind, type ProductKind, type Role } from '@shop/contracts';
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { latestPrices, quantitiesOf } from '../inventory/index.ts';
import { userNames } from '../users/index.ts';
import { colors, optionValues, products, variants } from './schema.ts';

interface Kinded {
    kind: ProductKind;
    price: number | null;
}

export function isGoods<T extends Kinded>(product: T): product is T & { kind: GoodsKind; price: number } {
    return product.kind !== 'service' && product.price !== null;
}

export function listed(db: Database) {
    const firstPicture = db
        .select({ picture: colors.picture })
        .from(colors)
        .where(and(eq(colors.productId, products.id), isNull(colors.deletedAt)))
        .orderBy(asc(colors.id))
        .limit(1);
    return {
        id: products.id,
        name: products.name,
        price: products.price,
        kind: products.kind,
        picture: sql<string>`(${firstPicture})`,
    };
}

export const rowsToCut = pageSize + 1;

export function cutPage<T extends { id: number }>(rows: T[]) {
    const page = rows.slice(0, pageSize);
    return { page, next: rows.length > pageSize ? (page.at(-1)?.id ?? null) : null };
}

function after(before: number | undefined) {
    return before === undefined ? undefined : lt(products.id, before);
}

export async function newestProducts(db: Database, limit: number, before?: number, filter?: SQL) {
    return db
        .select(listed(db))
        .from(products)
        .where(and(isNull(products.deletedAt), after(before), filter))
        .orderBy(desc(products.id))
        .limit(limit);
}

export async function listProducts(db: Database, role: Role, before?: number) {
    return withStock(db, await newestProducts(db, pageSize, before), role);
}

interface ListedProduct {
    id: number;
    variant?: { id: number };
}

export async function withStock<T extends ListedProduct>(db: Database, rows: T[], role: Role) {
    const ids = rows.map(({ id }) => id);
    const left = await countLeft(db, ids);
    const wholesale = role === 'main' ? await latestPrices(db, ids) : undefined;
    return rows.map((row) => ({
        ...row,
        left: left(row),
        ...(wholesale && { wholesale: wholesale.get(row.id) ?? null }),
    }));
}

export async function countLeft(db: Database, productIds: number[]) {
    const live = await db
        .select({ id: variants.id, productId: colors.productId })
        .from(variants)
        .innerJoin(colors, eq(colors.id, variants.colorId))
        .where(and(inArray(colors.productId, productIds), isNull(variants.deletedAt)));
    const quantities = await quantitiesOf(
        db,
        live.map(({ id }) => id),
    );
    return (product: ListedProduct) =>
        live
            .filter(({ id, productId }) => productId === product.id && (!product.variant || id === product.variant.id))
            .reduce((total, { id }) => total + (quantities.get(id) ?? 0), 0);
}

export async function listDeletedProducts(db: Database, before?: number) {
    const rows = await db
        .select({ ...listed(db), deletedAt: products.deletedAt, deletedBy: products.deletedBy })
        .from(products)
        .where(and(isNotNull(products.deletedAt), after(before)))
        .orderBy(desc(products.id))
        .limit(pageSize);
    const names = await userNames(
        db,
        rows.flatMap(({ deletedBy }) => deletedBy ?? []),
    );
    return rows.map(({ deletedBy, ...row }) => ({ ...row, deletedBy: names.get(deletedBy ?? 0) }));
}

export async function findGoods(db: Database, id: number) {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    if (!product || !isGoods(product)) throw new AppError('not_found');
    return product;
}

async function listOptions(db: Database, productId: number) {
    return {
        colors: await db
            .select({
                id: colors.id,
                name: colors.name,
                picture: colors.picture,
                deleted: sql<boolean>`${isNotNull(colors.deletedAt)}`,
            })
            .from(colors)
            .where(eq(colors.productId, productId))
            .orderBy(asc(colors.id)),
        values: await db
            .select({
                id: optionValues.id,
                name: optionValues.name,
                deleted: sql<boolean>`${isNotNull(optionValues.deletedAt)}`,
            })
            .from(optionValues)
            .where(eq(optionValues.productId, productId))
            .orderBy(asc(optionValues.id)),
    };
}

export function variantLabel(color: string | null, value: string | null) {
    return [color, value].filter(Boolean).join(' · ');
}

export async function listVariants(db: Database, productId: number) {
    const rows = await db
        .select({
            id: variants.id,
            colorId: variants.colorId,
            valueId: variants.valueId,
            barcode: variants.barcode,
            color: colors.name,
            value: optionValues.name,
            picture: colors.picture,
        })
        .from(variants)
        .innerJoin(colors, eq(colors.id, variants.colorId))
        .leftJoin(optionValues, eq(optionValues.id, variants.valueId))
        .where(eq(colors.productId, productId))
        .orderBy(asc(variants.colorId), asc(variants.valueId));
    return rows.map(({ color, value, ...variant }) => ({
        ...variant,
        label: variantLabel(color, value),
    }));
}

export async function checkVisible(db: Database, id: number, role: Role) {
    const product = await findGoods(db, id);
    if (product.deletedAt && role !== 'main') throw new AppError('not_found');
    return product;
}

export async function liveOptions(db: Database, productId: number) {
    const options = await listOptions(db, productId);
    const liveColors = options.colors.filter(({ deleted }) => !deleted);
    const liveValues = options.values.filter(({ deleted }) => !deleted);
    const shown = (await listVariants(db, productId)).filter(
        ({ colorId, valueId }) =>
            liveColors.some((color) => color.id === colorId) &&
            (liveValues.length === 0 ? valueId === null : liveValues.some((value) => value.id === valueId)),
    );
    const quantities = await quantitiesOf(
        db,
        shown.map((variant) => variant.id),
    );
    return {
        colors: liveColors,
        values: liveValues,
        variants: shown.map(({ id, colorId, valueId, label, picture }) => ({
            id,
            colorId,
            valueId,
            label,
            picture,
            quantity: quantities.get(id) ?? 0,
        })),
    };
}

export async function getProduct(db: Database, id: number, role: Role) {
    const { name, price, kind, deletedAt } = await checkVisible(db, id, role);
    const options = await liveOptions(db, id);
    return {
        id,
        name,
        price,
        kind,
        deleted: deletedAt !== null,
        ...options,
        left: options.variants.reduce((total, { quantity }) => total + quantity, 0),
        ...(role === 'main' && { wholesale: (await latestPrices(db, [id])).get(id) ?? null }),
    };
}

export async function getProductToEdit(db: Database, id: number) {
    const { version, name, price, description, optionName, searchWords, categoryId, kind, deletedAt } = await findGoods(
        db,
        id,
    );
    if (deletedAt) throw new AppError('not_found');
    const options = await listOptions(db, id);
    return {
        id,
        version,
        name,
        price,
        description,
        optionName,
        searchWords,
        categoryId,
        kind,
        ...options,
        variants: (await listVariants(db, id)).map(({ id: variantId, colorId, valueId, barcode }) => ({
            id: variantId,
            colorId,
            valueId,
            barcode,
        })),
    };
}
