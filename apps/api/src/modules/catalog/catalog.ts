import { pageSize, type Role } from '@shop/contracts';
import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { userNames } from '../users/index.ts';
import { colors, optionValues, priceChanges, products, variants } from './schema.ts';

function listed(db: Database) {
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
        picture: sql<string>`(${firstPicture})`,
    };
}

function after(before: number | undefined) {
    return before === undefined ? undefined : lt(products.id, before);
}

export async function listProducts(db: Database, before?: number) {
    return db
        .select(listed(db))
        .from(products)
        .where(and(isNull(products.deletedAt), after(before)))
        .orderBy(desc(products.id))
        .limit(pageSize);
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

async function findProduct(db: Database, id: number) {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    if (!product) throw new AppError('not_found');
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

async function listPriceChanges(db: Database, productId: number) {
    const changes = await db
        .select()
        .from(priceChanges)
        .where(eq(priceChanges.productId, productId))
        .orderBy(desc(priceChanges.id));
    const names = await userNames(
        db,
        changes.map(({ userId }) => userId),
    );
    return changes.map(({ id, oldPrice, newPrice, at, userId }) => ({
        id,
        oldPrice,
        newPrice,
        at,
        by: names.get(userId),
    }));
}

export async function getProduct(db: Database, id: number, role: Role) {
    const { name, price, optionName, deletedAt } = await findProduct(db, id);
    if (deletedAt && role !== 'main') throw new AppError('not_found');
    const options = await listOptions(db, id);
    return {
        id,
        name,
        price,
        optionName,
        deleted: deletedAt !== null,
        colors: options.colors.filter(({ deleted }) => !deleted),
        values: options.values.filter(({ deleted }) => !deleted),
        history: await listPriceChanges(db, id),
    };
}

export async function getProductToEdit(db: Database, id: number) {
    const { version, name, price, description, optionName, searchWords, deletedAt } = await findProduct(db, id);
    if (deletedAt) throw new AppError('not_found');
    const options = await listOptions(db, id);
    const colorIds = options.colors.map((color) => color.id);
    return {
        id,
        version,
        name,
        price,
        description,
        optionName,
        searchWords,
        ...options,
        variants: await db
            .select({
                id: variants.id,
                colorId: variants.colorId,
                valueId: variants.valueId,
                barcode: variants.barcode,
            })
            .from(variants)
            .where(inArray(variants.colorId, colorIds))
            .orderBy(asc(variants.colorId), asc(variants.valueId)),
    };
}
