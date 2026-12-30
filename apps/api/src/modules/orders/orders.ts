import type { NewOrder, OrderEdit, OrderStep, Payment, SignedInUser } from '@shop/contracts';
import { and, asc, eq, gt, inArray, not, notExists, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { listSaleVariants, lockVariants } from '../catalog/index.ts';
import { sell, takeBack } from '../inventory/index.ts';
import { findByCode, isOneOf, listLines, readOwed } from './reading.ts';
import { orderHistory, orderLines, orders } from './schema.ts';
import { checkStep, findStep, isEditable, type Step } from './steps.ts';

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
        await sell(tx, { orderNumber, userId, lines: await onlyGoods(tx, lines) });
        return { id: orderNumber, repeated: false };
    });
}

type Mover = Pick<SignedInUser, 'id' | 'role'>;

export async function changeState(db: Database, id: number, { version, state }: OrderStep, user: Mover) {
    await db.transaction(async (tx) => {
        const order = await lockOrder(tx, id, version);
        await moveOrders(tx, await checkStep(tx, order, state, user.role), eq(orders.id, id), user.id);
        if (state === 'cancelled') await returnGoods(tx, id, user.id);
    });
}

export async function payOwed(db: Database, { proof, count, amount, excluded }: Payment, user: Mover) {
    return db.transaction(async (tx) => {
        await lockOrders(tx, eq(orders.state, 'delivered'));
        if ((await readOwed(tx)).proof !== proof) throw new AppError('order_changed');
        const step = findStep('delivered', 'paid', user.role);
        const { historyId, ...moved } = await moveOrders(tx, step, not(isOneOf(excluded)), user.id);
        if (historyId === null || moved.count !== count || moved.amount !== amount) throw new AppError('order_changed');
        return { id: historyId };
    });
}

export async function undoPayment(db: Database, id: number, user: Mover) {
    await db.transaction(async (tx) => {
        const paid = await lockOrders(tx, inArray(orders.id, listPaid(tx, id)));
        if (paid === 0) throw new AppError('not_found');
        const later = alias(orderHistory, 'later');
        const isLater = and(eq(later.orderNumber, orderHistory.orderNumber), gt(later.id, orderHistory.id));
        const unchanged = listPaid(tx, id, notExists(tx.select().from(later).where(isLater)));
        const step = findStep('paid', 'delivered', user.role);
        const { count: moved } = await moveOrders(tx, step, inArray(orders.id, unchanged), user.id);
        if (moved !== paid) throw new AppError('order_changed');
    });
}

function listPaid(tx: Database, paymentId: number, wanted?: SQL) {
    const payment = alias(orderHistory, 'payment');
    return tx
        .select({ orderNumber: orderHistory.orderNumber })
        .from(orderHistory)
        .innerJoin(payment, and(eq(payment.at, orderHistory.at), eq(payment.userId, orderHistory.userId)))
        .where(and(eq(payment.id, paymentId), eq(payment.kind, 'paid'), eq(orderHistory.kind, 'paid'), wanted));
}

async function moveOrders(tx: Database, { from, to, only, history = to }: Step, chosen: SQL, userId: number) {
    const moved = tx
        .update(orders)
        .set({ state: to, version: sql`${orders.version} + 1` })
        .where(and(eq(orders.state, from), only && eq(orders.kind, only), chosen))
        .returning({ id: orders.id, price: orders.price });
    const { rows } = await tx.execute<{ count: string; amount: string; historyId: number | null }>(sql`
        with moved as ${moved}, written as (
            insert into ${orderHistory} (order_number, user_id, kind)
            select id, ${userId}::int, ${history} from moved returning id
        )
        select count(*), sum(price) as amount, (select min(id) from written) as "historyId" from moved`);
    return { count: Number(rows[0]?.count), amount: Number(rows[0]?.amount), historyId: rows[0]?.historyId ?? null };
}

async function returnGoods(tx: Database, orderNumber: number, userId: number) {
    const lines = await onlyGoods(tx, await listLines(tx, orderNumber));
    await lockVariants(
        tx,
        lines.map(({ variantId }) => variantId),
    );
    await takeBack(tx, { orderNumber, userId, lines });
}

async function onlyGoods<T extends { variantId: number }>(tx: Database, lines: T[]) {
    const variants = await listSaleVariants(
        tx,
        lines.map(({ variantId }) => variantId),
    );
    return lines.filter(({ variantId }) => variants.some(({ id, kind }) => id === variantId && kind !== 'service'));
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

async function lockOrders(tx: Database, chosen: SQL) {
    const locked = tx.select({ id: orders.id }).from(orders).where(chosen).orderBy(asc(orders.id)).for('no key update');
    return tx.$count(locked.as('locked'));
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
        const { name, label } = saved ?? variant;
        const price = variant.kind === 'service' ? shownPrice : (saved ?? variant).price;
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
    const changes = (await onlyGoods(tx, lines)).map(({ variantId, quantity }) => {
        const before = held.find((line) => line.variantId === variantId)?.quantity ?? 0;
        return { variantId, added: quantity - before };
    });
    const more = changes.filter(({ added }) => added > 0);
    const fewer = changes.filter(({ added }) => added < 0);
    await sell(tx, { ...by, lines: more.map(({ variantId, added }) => ({ variantId, quantity: added })) });
    await takeBack(tx, { ...by, lines: fewer.map(({ variantId, added }) => ({ variantId, quantity: -added })) });
}
