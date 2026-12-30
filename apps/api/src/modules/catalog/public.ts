import { cartLimits, type Listing } from '@shop/contracts';
import { and, desc, isNull } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { readCategoryRow } from './categories.ts';
import { countLeft, cutPage, findGoods, isGoods, liveOptions, newestProducts, rowsToCut } from './catalog.ts';
import { isPublic, matchesFilters } from './filters.ts';
import { listSaleVariants } from './sale.ts';
import { products } from './schema.ts';
import { findProducts, type FoundProduct } from './search.ts';

export async function listPublicProducts(db: Database, listing: Listing) {
    const tiles = await readCategoryRow(db, listing.category);
    const { products: page, next } = await readPage(db, listing);
    return { products: await withSoldOut(db, page), next, ...tiles };
}

async function readPage(db: Database, listing: Listing) {
    const { q, before } = listing;
    const filter = matchesFilters(listing);
    if (q) return findProducts(db, q, before, filter, isPublic);
    const { page, next } = cutPage(await newestProducts(db, rowsToCut, before, filter));
    return { products: page, next };
}

async function withSoldOut(db: Database, rows: FoundProduct[]) {
    const left = await countLeft(
        db,
        rows.map(({ id }) => id),
    );
    return rows.filter(isGoods).map((row) => ({
        id: row.id,
        name: row.name,
        price: row.price,
        picture: row.picture,
        ...(row.variant && { variant: row.variant }),
        soldOut: left(row) === 0,
    }));
}

export async function getPublicProduct(db: Database, id: number) {
    const { name, price, description, optionName, kind, deletedAt } = await findGoods(db, id);
    if (deletedAt || kind !== 'public') throw new AppError('not_found');
    const { colors, values, variants } = await liveOptions(db, id);
    return {
        id,
        name,
        price,
        description,
        optionName,
        colors: colors.map((color) => ({ id: color.id, name: color.name, picture: color.picture })),
        values: values.map((value) => ({ id: value.id, name: value.name })),
        variants: variants.map((variant) => ({
            id: variant.id,
            colorId: variant.colorId,
            valueId: variant.valueId,
            left: Math.min(variant.quantity, cartLimits.pieces),
        })),
    };
}

export async function listCartVariants(db: Database, ids: number[]) {
    const rows = await listSaleVariants(db, ids, isPublic);
    return rows.filter(isGoods).map(({ id, name, label, price, picture, left, deleted }) => ({
        id,
        name,
        label,
        price,
        picture,
        left: deleted ? 0 : Math.min(left, cartLimits.pieces),
    }));
}

export async function listProductIds(db: Database) {
    const rows = await db
        .select({ id: products.id })
        .from(products)
        .where(and(isNull(products.deletedAt), isPublic))
        .orderBy(desc(products.id));
    return rows.map(({ id }) => id);
}
