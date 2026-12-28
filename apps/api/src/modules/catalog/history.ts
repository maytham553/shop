import { pageSize, type Role } from '@shop/contracts';
import { and, desc, eq, lt } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { listBatches, listMoves, listWholesaleChanges } from '../inventory/index.ts';
import { userNames } from '../users/index.ts';
import { checkVisible, listVariants } from './catalog.ts';
import { priceChanges } from './schema.ts';

async function listPriceChanges(db: Database, productId: number, before?: number) {
    return db
        .select()
        .from(priceChanges)
        .where(
            and(eq(priceChanges.productId, productId), before === undefined ? undefined : lt(priceChanges.id, before)),
        )
        .orderBy(desc(priceChanges.id))
        .limit(pageSize);
}

export async function listHistory(db: Database, productId: number, role: Role, before?: number) {
    await checkVisible(db, productId, role);
    const isMain = role === 'main';
    const variants = await listVariants(db, productId);
    const labels = new Map(variants.map(({ id, label }) => [id, label]));
    const labelOf = (variantId: number) => labels.get(variantId) ?? '';

    const stockIns = (await listBatches(db, productId, before)).map(({ price, lines, ...batch }) => ({
        ...batch,
        kind: 'in' as const,
        quantity: lines.reduce((total, { quantity }) => total + quantity, 0),
        lines: lines.map(({ variantId, quantity }) => ({ variantId, label: labelOf(variantId), quantity })),
        ...(isMain && { price }),
    }));
    const moves = (await listMoves(db, [...labels.keys()], before)).map(({ variantId, ...move }) => ({
        ...move,
        label: labelOf(variantId),
    }));
    const wholesale = isMain ? await listWholesaleChanges(db, productId, before) : [];
    const prices = await listPriceChanges(db, productId, before);

    const rows = [
        ...stockIns,
        ...moves,
        ...wholesale.map((change) => ({ ...change, kind: 'wholesale' as const })),
        ...prices.map(({ id, oldPrice, newPrice, userId, at }) => ({
            id,
            oldPrice,
            newPrice,
            userId,
            at,
            kind: 'price' as const,
        })),
    ]
        .sort((a, b) => b.id - a.id)
        .slice(0, pageSize);
    const names = await userNames(
        db,
        rows.map(({ userId }) => userId),
    );
    return rows.map(({ userId, ...row }) => ({ ...row, by: names.get(userId) }));
}
