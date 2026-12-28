import type { NewOrder, OrderEdit, OrderStep, SignedInUser } from '@shop/contracts';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { listSaleVariants, lockVariants } from '../catalog/index.ts';
import { sell, takeBack } from '../inventory/index.ts';
import { findByCode, listLines } from './reading.ts';
import { orderHistory, orderLines, orders } from './schema.ts';
import { isEditable, openSteps } from './steps.ts';

type SavedLines = Awaited<ReturnType<typeof listLines>>;

export async function confirmOrder(db: Database, { lines, ...details }: NewOrder, userId: number) {
    return db.transaction(async (tx) => {
        const [added] = await tx
            .insert(orders)
            .values({ ...details, state: details.kind === 'direct' ? 'paid' : 'new' })
            .onConflictDoNothing()
            .returning();
        if (!added) {
            const saved = await findByCode(tx, details.code);
            if (!saved) throw new Error(`No order has the code ${details.code}`);
            return { id: saved.id, repeated: true };
        }

        const orderNumber = added.id;
        const checked = await checkLines(tx, lines, []);
        await tx.insert(orderLines).values(checked.map((line) => ({ ...line, orderNumber })));
        await tx.insert(orderHistory).values({ orderNumber, userId, kind: 'created' });
        await sell(tx, { orderNumber, userId, lines });
        return { id: orderNumber, repeated: false };
    });
}

export async function changeState(
    db: Database,
    id: number,
    { version, state }: OrderStep,
    user: Pick<SignedInUser, 'id' | 'role'>,
) {
    await db.transaction(async (tx) => {
        const order = await lockOrder(tx, id, version);
        const open = await openSteps(tx, order, user.role);
        if (!open.includes(state)) throw new AppError('step_refused');
        if (state === 'cancelled') {
            const lines = await listLines(tx, id);
            await lockVariants(
                tx,
                lines.map(({ variantId }) => variantId),
            );
            await takeBack(tx, { orderNumber: id, userId: user.id, lines });
        }
        await tx
            .update(orders)
            .set({ state, version: version + 1 })
            .where(eq(orders.id, id));
        await tx.insert(orderHistory).values({ orderNumber: id, userId: user.id, kind: state });
    });
}

export async function editOrder(db: Database, id: number, edit: OrderEdit, userId: number) {
    const { version, lines, ...details } = edit;
    await db.transaction(async (tx) => {
        const order = await lockOrder(tx, id, version);
        if (!isEditable(order)) throw new AppError('step_refused');
        const held = await listLines(tx, id);
        const checked = await checkLines(tx, lines, held);
        await changeLines(tx, { orderNumber: id, userId }, held, checked);
        await tx
            .update(orders)
            .set({ ...details, version: version + 1 })
            .where(eq(orders.id, id));
        await tx.insert(orderHistory).values({
            orderNumber: id,
            userId,
            kind: 'edited',
            ...(details.price !== order.price && { oldPrice: order.price, newPrice: details.price }),
        });
    });
}

async function lockOrder(tx: Database, id: number, version: number) {
    const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for('no key update');
    if (!order) throw new AppError('not_found');
    if (order.version !== version) throw new AppError('order_changed');
    return order;
}

async function checkLines(tx: Database, lines: NewOrder['lines'], held: SavedLines) {
    const ids = [...lines, ...held].map(({ variantId }) => variantId);
    await lockVariants(tx, ids);
    const variants = await listSaleVariants(tx, ids);
    return lines.map(({ variantId, quantity, price: shownPrice }) => {
        const variant = variants.find(({ id }) => id === variantId);
        if (!variant) throw new AppError('invalid_input');
        const saved = held.find((line) => line.variantId === variantId);
        if (variant.deleted && quantity > (saved?.quantity ?? 0)) throw new AppError('product_deleted');
        const { name, label, price } = saved ?? variant;
        if (price !== shownPrice) throw new AppError('price_changed');
        return { variantId, quantity, name, label, price };
    });
}

async function changeLines(
    tx: Database,
    by: { orderNumber: number; userId: number },
    held: SavedLines,
    wanted: SavedLines,
) {
    const removed = held
        .filter(({ variantId }) => !wanted.some((line) => line.variantId === variantId))
        .map((line) => ({ ...line, quantity: 0 }));
    const lines = [...wanted, ...removed];
    await tx
        .insert(orderLines)
        .values(lines.map((line) => ({ ...line, orderNumber: by.orderNumber })))
        .onConflictDoUpdate({
            target: [orderLines.orderNumber, orderLines.variantId],
            set: {
                name: sql`excluded.name`,
                label: sql`excluded.label`,
                price: sql`excluded.price`,
                quantity: sql`excluded.quantity`,
            },
        });
    const changes = lines.map(({ variantId, quantity }) => {
        const before = held.find((line) => line.variantId === variantId)?.quantity ?? 0;
        return { variantId, added: quantity - before };
    });
    const more = changes.filter(({ added }) => added > 0);
    const fewer = changes.filter(({ added }) => added < 0);
    await sell(tx, { ...by, lines: more.map(({ variantId, added }) => ({ variantId, quantity: added })) });
    await takeBack(tx, { ...by, lines: fewer.map(({ variantId, added }) => ({ variantId, quantity: -added })) });
}
