import type { NewService, Service } from '@shop/contracts';
import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { lockCurrency } from '../settings/index.ts';
import { matchVariants, reserveProductId } from './editing.ts';
import { colors, products } from './schema.ts';

function isLiveService(id: number) {
    return and(eq(products.id, id), eq(products.kind, 'service'), isNull(products.deletedAt));
}

export async function addService(db: Database, { name, currency }: NewService) {
    await db.transaction(async (tx) => {
        await lockCurrency(tx, currency);
        const id = await reserveProductId(tx);
        await tx.insert(products).values({ id, kind: 'service', name });
        await tx.insert(colors).values({ productId: id, picture: '' });
        await matchVariants(tx, id);
    });
}

export async function getService(db: Database, id: number) {
    const [service] = await db.select({ id: products.id, name: products.name }).from(products).where(isLiveService(id));
    if (!service) throw new AppError('not_found');
    return service;
}

export async function renameService(db: Database, id: number, { name }: Service) {
    const renamed = await db.update(products).set({ name }).where(isLiveService(id)).returning();
    if (renamed.length === 0) throw new AppError('not_found');
}
