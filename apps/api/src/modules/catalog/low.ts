import { pageSize, type LowPage } from '@shop/contracts';
import { and, asc, count, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { lowVariants } from '../inventory/index.ts';
import { isGoods } from './catalog.ts';
import { listSaleVariants } from './sale.ts';
import { variants } from './schema.ts';

export async function countLow(db: Database) {
    const low = lowVariants(db);
    const [live] = await db
        .select({ count: count() })
        .from(low)
        .innerJoin(variants, eq(variants.id, low.variantId))
        .where(isNull(variants.deletedAt));
    return live?.count ?? 0;
}

export async function listLow(db: Database, last?: LowPage) {
    const low = lowVariants(db);
    const isAfter = last && sql`(${low.left}, ${low.variantId}) > (${last.left}, ${last.after})`;
    const page = await db
        .select({ id: low.variantId })
        .from(low)
        .innerJoin(variants, eq(variants.id, low.variantId))
        .where(and(isNull(variants.deletedAt), isAfter))
        .orderBy(asc(low.left), asc(low.variantId))
        .limit(pageSize);
    const found = await listSaleVariants(
        db,
        page.map(({ id }) => id),
    );
    return found
        .filter(isGoods)
        .toSorted((a, b) => a.left - b.left || a.id - b.id)
        .map(({ id, productId, name, label, picture, left }) => ({ id, productId, name, label, picture, left }));
}
