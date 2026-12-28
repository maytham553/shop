import type { Counts, StockIn } from '@shop/contracts';
import { and, asc, desc, eq, inArray, sql, sum } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { batches, entries, wholesaleChanges } from './schema.ts';

interface Line {
    variantId: number;
    quantity: number;
}

interface Pieces extends Line {
    batchId: number;
}

interface OrderLines {
    orderNumber: number;
    userId: number;
    lines: Line[];
}

export async function addStock(tx: Database, productId: number, stockIn: StockIn, userId: number) {
    const { lines, ...details } = stockIn;
    const [batch] = await tx
        .insert(batches)
        .values({ ...details, productId, userId })
        .onConflictDoNothing()
        .returning();
    if (!batch) throw new AppError('stock_exists');
    await tx.insert(entries).values(lines.map((line) => ({ ...line, batchId: batch.id, kind: 'in' as const, userId })));
}

export async function sell(tx: Database, { orderNumber, userId, lines }: OrderLines) {
    const pieces = await listPieces(
        tx,
        lines.map(({ variantId }) => variantId),
    );
    const sold = lines.flatMap((line) => take(pieces, line));
    await tx
        .insert(entries)
        .values(
            sold.map((part) => ({ ...part, quantity: -part.quantity, kind: 'sale' as const, orderNumber, userId })),
        );
}

export async function takeBack(tx: Database, { orderNumber, userId, lines }: OrderLines) {
    const held = await listHeldBy(tx, orderNumber);
    const returned = lines.flatMap((line) => take(held, line));
    await tx
        .insert(entries)
        .values(returned.map((part) => ({ ...part, kind: 'return' as const, orderNumber, userId })));
}

export async function correctCounts(tx: Database, productId: number, { note, lines }: Counts, userId: number) {
    const pieces = await listPieces(
        tx,
        lines.map(({ variantId }) => variantId),
    );
    const latest = await findLatestBatch(tx, productId);
    const corrections = lines.flatMap(({ variantId, recorded, counted }) => {
        const ofVariant = pieces.filter((part) => part.variantId === variantId);
        if (recorded !== ofVariant.reduce((total, { quantity }) => total + quantity, 0)) {
            throw new AppError('count_changed');
        }
        const quantity = counted - recorded;
        if (quantity === 0) return [];
        if (quantity < 0) {
            return take(pieces, { variantId, quantity: -quantity }).map((part) => ({
                ...part,
                quantity: -part.quantity,
            }));
        }
        const batchId = ofVariant.at(-1)?.batchId ?? latest?.id;
        if (batchId === undefined) throw new AppError('stock_in_needed');
        return [{ variantId, batchId, quantity }];
    });
    if (corrections.length === 0) return;
    await tx.insert(entries).values(corrections.map((part) => ({ ...part, kind: 'fix' as const, note, userId })));
}

export async function correctWholesale(
    db: Database,
    productId: number,
    batchId: number,
    newPrice: number,
    userId: number,
) {
    await db.transaction(async (tx) => {
        const [batch] = await tx
            .select()
            .from(batches)
            .where(and(eq(batches.id, batchId), eq(batches.productId, productId)))
            .for('no key update');
        if (!batch) throw new AppError('not_found');
        if (batch.price === newPrice) return;
        await tx.insert(wholesaleChanges).values({ batchId, oldPrice: batch.price, newPrice, userId });
        await tx.update(batches).set({ price: newPrice }).where(eq(batches.id, batchId));
    });
}

function take(pieces: Pieces[], { variantId, quantity }: Line) {
    let needed = quantity;
    const taken: Pieces[] = [];
    for (const part of pieces) {
        const amount = part.variantId === variantId ? Math.min(needed, part.quantity) : 0;
        if (amount === 0) continue;
        taken.push({ variantId, batchId: part.batchId, quantity: amount });
        part.quantity -= amount;
        needed -= amount;
    }
    if (needed > 0) throw new AppError('not_enough_stock');
    return taken;
}

async function listPieces(tx: Database, variantIds: number[]): Promise<Pieces[]> {
    return tx
        .select({
            variantId: entries.variantId,
            batchId: entries.batchId,
            quantity: sum(entries.quantity).mapWith(Number),
        })
        .from(entries)
        .innerJoin(batches, eq(batches.id, entries.batchId))
        .where(inArray(entries.variantId, variantIds))
        .groupBy(entries.variantId, entries.batchId, batches.at)
        .orderBy(asc(batches.at), asc(entries.batchId));
}

async function listHeldBy(tx: Database, orderNumber: number): Promise<Pieces[]> {
    const lastSale = sql`max(${entries.id}) filter (where ${eq(entries.kind, 'sale')})`;
    return tx
        .select({
            variantId: entries.variantId,
            batchId: entries.batchId,
            quantity: sql`-sum(${entries.quantity})`.mapWith(Number),
        })
        .from(entries)
        .where(eq(entries.orderNumber, orderNumber))
        .groupBy(entries.variantId, entries.batchId)
        .orderBy(desc(lastSale));
}

async function findLatestBatch(tx: Database, productId: number) {
    const [latest] = await tx
        .select()
        .from(batches)
        .where(eq(batches.productId, productId))
        .orderBy(desc(batches.at), desc(batches.id))
        .limit(1);
    return latest;
}
