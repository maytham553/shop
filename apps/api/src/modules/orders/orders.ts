import type { NewOrder, OrderEdit, OrderState, OrderStep, SeenOrder, Settlement, SignedInUser } from '@shop/contracts';
import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { listSaleVariants, lockVariants } from '../catalog/index.ts';
import { sell, takeBack } from '../inventory/index.ts';
import { findByCode, listLines } from './reading.ts';
import { orderHistory, orderLines, orders } from './schema.ts';
import { isEditable, checkStep } from './steps.ts';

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

type Mover = Pick<SignedInUser, 'id' | 'role'>;

export async function changeState(db: Database, id: number, { version, state }: OrderStep, user: Mover) {
    await db.transaction(async (tx) => {
        await moveOrders(tx, { state, orders: [{ id, version }] }, user);
        if (state === 'cancelled') await returnGoods(tx, id, user.id);
    });
}

export async function settleOrders(db: Database, settlement: Settlement, user: Mover) {
    return db.transaction((tx) => moveOrders(tx, settlement, user));
}

async function moveOrders(
    tx: Database,
    { state, orders: seen }: { state: OrderState; orders: SeenOrder[] },
    user: Mover,
) {
    const history = [];
    for (const order of await lockOrders(tx, seen)) {
        const kind = await checkStep(tx, order, state, user.role);
        history.push({ orderNumber: order.id, userId: user.id, kind });
    }
    await tx.insert(orderHistory).values(history);
    return tx
        .update(orders)
        .set({ state, version: sql`${orders.version} + 1` })
        .where(
            inArray(
                orders.id,
                seen.map(({ id }) => id),
            ),
        )
        .returning({ id: orders.id, version: orders.version });
}

async function returnGoods(tx: Database, orderNumber: number, userId: number) {
    const lines = await listLines(tx, orderNumber);
    await lockVariants(
        tx,
        lines.map(({ variantId }) => variantId),
    );
    await takeBack(tx, { orderNumber, userId, lines });
}

export async function editOrder(db: Database, id: number, edit: OrderEdit, userId: number) {
    const { version, lines, ...details } = edit;
    await db.transaction(async (tx) => {
        const [order] = await lockOrders(tx, [{ id, version }]);
        if (!order || !isEditable(order)) throw new AppError('step_refused');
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

async function lockOrders(tx: Database, seen: SeenOrder[]) {
    const versions = new Map(seen.map(({ id, version }) => [id, version]));
    const locked = await tx
        .select()
        .from(orders)
        .where(inArray(orders.id, [...versions.keys()]))
        .orderBy(asc(orders.id))
        .for('no key update');
    if (locked.length < versions.size) throw new AppError('not_found');
    if (locked.some(({ id, version }) => version !== versions.get(id))) throw new AppError('order_changed');
    return locked;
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
