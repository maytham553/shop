import { and, asc, eq, inArray, isNotNull, isNull, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { quantitiesOf } from '../inventory/index.ts';
import { isGoods, variantLabel } from './catalog.ts';
import { colors, optionValues, products, variants } from './schema.ts';
import { findProducts } from './search.ts';

export async function listSaleVariants(db: Database, ids: number[], filter?: SQL) {
    return readSaleVariants(db, and(inArray(variants.id, ids), filter));
}

export async function findSaleVariants(db: Database, typed: string) {
    const { products: found, next } = await findProducts(db, typed);
    const scanned = found[0]?.variant;
    if (scanned) return { variants: await listSaleVariants(db, [scanned.id]), hasMore: false };
    const productIds = found.map(({ id }) => id);
    const live = await readSaleVariants(db, and(inArray(products.id, productIds), isNull(variants.deletedAt)));
    return {
        variants: productIds.flatMap((id) => live.filter(({ productId }) => productId === id)),
        hasMore: next !== null,
    };
}

async function readSaleVariants(db: Database, wanted: SQL | undefined) {
    const rows = await db
        .select({
            id: variants.id,
            productId: products.id,
            name: products.name,
            kind: products.kind,
            price: products.price,
            picture: colors.picture,
            color: colors.name,
            value: optionValues.name,
            deleted: sql<boolean>`${isNotNull(variants.deletedAt)}`,
        })
        .from(variants)
        .innerJoin(colors, eq(colors.id, variants.colorId))
        .innerJoin(products, eq(products.id, colors.productId))
        .leftJoin(optionValues, eq(optionValues.id, variants.valueId))
        .where(wanted)
        .orderBy(asc(variants.colorId), asc(variants.valueId));
    const quantities = await quantitiesOf(
        db,
        rows.map(({ id }) => id),
    );
    return rows.map(({ color, value, ...row }) => {
        const variant = { ...row, label: variantLabel(color, value) };
        if (isGoods(variant)) return { ...variant, left: quantities.get(variant.id) ?? 0 };
        return { ...variant, kind: 'service' as const, price: null, left: null };
    });
}
