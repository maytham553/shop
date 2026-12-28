import type { Counts, StockIn } from '@shop/contracts';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { addStock, correctCounts, findBatch } from '../inventory/index.ts';
import { listVariants } from './catalog.ts';
import { lockVariantsOf } from './locks.ts';

export async function addProductStock(db: Database, productId: number, stockIn: StockIn, userId: number) {
    await db.transaction(async (tx) => {
        await lockSentVariants(tx, productId, stockIn.lines);
        await addStock(tx, productId, stockIn, userId);
    });
}

export async function correctProductCounts(db: Database, productId: number, counts: Counts, userId: number) {
    await db.transaction(async (tx) => {
        await lockSentVariants(tx, productId, counts.lines);
        await correctCounts(tx, productId, counts, userId);
    });
}

async function lockSentVariants(tx: Database, productId: number, sent: { variantId: number }[]) {
    const known = await lockVariantsOf(tx, productId);
    if (known.length === 0) throw new AppError('not_found');
    for (const { variantId } of sent) {
        const variant = known.find(({ id }) => id === variantId);
        if (!variant) throw new AppError('invalid_input');
        if (variant.deletedAt) throw new AppError('product_changed');
    }
}

export async function getBatch(db: Database, productId: number, batchId: number) {
    const { id, at, price, lines } = await findBatch(db, productId, batchId);
    const labels = new Map((await listVariants(db, productId)).map((variant) => [variant.id, variant.label]));
    return { id, at, price, lines: lines.map((line) => ({ ...line, label: labels.get(line.variantId) ?? '' })) };
}
