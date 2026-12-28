import type { NewOrder } from '@shop/contracts';
import { eq } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { listSaleVariants, lockVariants } from '../catalog/index.ts';
import { sell } from '../inventory/index.ts';
import { orderHistory, orderLines, orders } from './schema.ts';

export async function confirmOrder(db: Database, { lines, ...details }: NewOrder, userId: number) {
    return db.transaction(async (tx) => {
        const [added] = await tx
            .insert(orders)
            .values({ ...details, state: details.kind === 'direct' ? 'paid' : 'new' })
            .onConflictDoNothing()
            .returning();
        if (!added) return { id: await findByCode(tx, details.code), repeated: true };

        const orderNumber = added.id;
        const checked = await checkLines(tx, lines);
        await tx.insert(orderLines).values(checked.map((line) => ({ ...line, orderNumber })));
        await tx.insert(orderHistory).values({ orderNumber, userId, kind: 'created' });
        await sell(tx, { orderNumber, userId, lines });
        return { id: orderNumber, repeated: false };
    });
}

async function findByCode(db: Database, code: string) {
    const [order] = await db.select().from(orders).where(eq(orders.code, code));
    if (!order) throw new Error(`No order has the code ${code}`);
    return order.id;
}

async function checkLines(tx: Database, lines: NewOrder['lines']) {
    const ids = lines.map(({ variantId }) => variantId);
    await lockVariants(tx, ids);
    const variants = await listSaleVariants(tx, ids);
    return lines.map((line) => {
        const variant = variants.find(({ id }) => id === line.variantId);
        if (!variant) throw new AppError('invalid_input');
        if (variant.deleted) throw new AppError('product_deleted');
        if (variant.price !== line.price) throw new AppError('price_changed');
        return { ...line, name: variant.name, label: variant.label };
    });
}
