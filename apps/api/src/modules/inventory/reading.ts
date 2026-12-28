import { lowStock, pageSize, type EntryKind } from '@shop/contracts';
import { and, asc, desc, eq, gte, inArray, lt, lte, max, ne, sql, sum, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { batches, entries, wholesaleChanges } from './schema.ts';

export async function quantitiesOf(db: Database, variantIds: number[]) {
    const rows = await db
        .select({ variantId: entries.variantId, quantity: sum(entries.quantity).mapWith(Number) })
        .from(entries)
        .where(inArray(entries.variantId, variantIds))
        .groupBy(entries.variantId);
    return new Map(rows.map(({ variantId, quantity }) => [variantId, quantity]));
}

export async function listLowVariants(db: Database) {
    const rows = await db
        .select({ variantId: entries.variantId })
        .from(entries)
        .groupBy(entries.variantId)
        .having(lte(sum(entries.quantity), lowStock));
    return rows.map(({ variantId }) => variantId);
}

export async function latestPrices(db: Database, productIds: number[]) {
    const rows = await db
        .selectDistinctOn([batches.productId], { productId: batches.productId, price: batches.price })
        .from(batches)
        .where(inArray(batches.productId, productIds))
        .orderBy(batches.productId, desc(batches.at), desc(batches.id));
    return new Map(rows.map(({ productId, price }) => [productId, price]));
}

export async function orderCosts(db: Database, orderNumbers: number[]) {
    const rows = await db
        .select({
            orderNumber: entries.orderNumber,
            cost: sql`-sum(${entries.quantity} * ${batches.price})`.mapWith(Number),
        })
        .from(entries)
        .innerJoin(batches, eq(batches.id, entries.batchId))
        .where(inArray(entries.orderNumber, orderNumbers))
        .groupBy(entries.orderNumber);
    return new Map(rows.map(({ orderNumber, cost }) => [orderNumber, cost]));
}

export async function listLosses(db: Database, since: Date) {
    return db
        .select({ at: entries.at, cost: sql`-${entries.quantity} * ${batches.price}`.mapWith(Number) })
        .from(entries)
        .innerJoin(batches, eq(batches.id, entries.batchId))
        .where(and(eq(entries.kind, 'fix'), lt(entries.quantity, 0), gte(entries.at, since)));
}

export async function findBatch(db: Database, productId: number, batchId: number) {
    const [batch] = await readBatches(db, and(eq(batches.productId, productId), eq(batches.id, batchId)));
    if (!batch) throw new AppError('not_found');
    return batch;
}

export async function listBatches(db: Database, productId: number, before?: number) {
    return readBatches(
        db,
        and(eq(batches.productId, productId), before === undefined ? undefined : lt(batches.id, before)),
    );
}

async function readBatches(db: Database, wanted: SQL | undefined) {
    const found = await db.select().from(batches).where(wanted).orderBy(desc(batches.id)).limit(pageSize);
    const added = await db
        .select()
        .from(entries)
        .where(
            and(
                inArray(
                    entries.batchId,
                    found.map(({ id }) => id),
                ),
                eq(entries.kind, 'in'),
            ),
        )
        .orderBy(asc(entries.id));
    return found.map(({ id, price, note, userId, at }) => ({
        id,
        price,
        note,
        userId,
        at,
        lines: added
            .filter(({ batchId }) => batchId === id)
            .map(({ variantId, quantity }) => ({ variantId, quantity })),
    }));
}

export async function listMoves(db: Database, variantIds: number[], before?: number) {
    const id = max(entries.id);
    const { variantId, kind, orderNumber, note, userId, at } = entries;
    return db
        .select({
            id: id.mapWith(Number),
            variantId,
            kind: sql<Exclude<EntryKind, 'in'>>`${kind}`,
            orderNumber,
            note,
            userId,
            at,
            quantity: sum(entries.quantity).mapWith(Number),
        })
        .from(entries)
        .where(and(inArray(variantId, variantIds), ne(kind, 'in')))
        .groupBy(variantId, kind, orderNumber, note, userId, at)
        .having(before === undefined ? undefined : lt(id, before))
        .orderBy(desc(id))
        .limit(pageSize);
}

export async function listWholesaleChanges(db: Database, productId: number, before?: number) {
    const { id, oldPrice, newPrice, userId, at } = wholesaleChanges;
    return db
        .select({ id, oldPrice, newPrice, userId, at, batchAt: batches.at })
        .from(wholesaleChanges)
        .innerJoin(batches, eq(batches.id, wholesaleChanges.batchId))
        .where(and(eq(batches.productId, productId), before === undefined ? undefined : lt(id, before)))
        .orderBy(desc(id))
        .limit(pageSize);
}
