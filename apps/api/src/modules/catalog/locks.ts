import { asc, eq, inArray, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { categories, colors, products, variants } from './schema.ts';

export async function lockCategory(tx: Database, id: number | null) {
    if (id === null) return;
    const [category] = await tx.select().from(categories).where(eq(categories.id, id)).for('key share');
    if (!category) throw new AppError('category_changed');
}

export async function lockProduct(tx: Database, id: number) {
    const [product] = await tx.select().from(products).where(eq(products.id, id)).for('no key update');
    if (!product) throw new AppError('not_found');
    return product;
}

export function ofProduct(tx: Database, productId: number) {
    return inArray(variants.colorId, tx.select({ id: colors.id }).from(colors).where(eq(colors.productId, productId)));
}

export async function lockVariantsOf(tx: Database, productId: number) {
    return lockWhere(tx, ofProduct(tx, productId));
}

export async function lockVariants(tx: Database, ids: number[]) {
    return lockWhere(tx, inArray(variants.id, ids));
}

async function lockWhere(tx: Database, wanted: SQL) {
    return tx.select().from(variants).where(wanted).orderBy(asc(variants.id)).for('update');
}
