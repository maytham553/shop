import { goodsPrice, pageSize, type OrderState, type Role } from '@shop/contracts';
import { and, asc, count, desc, eq, gt, gte, lt, ne, not, or, sql, sum, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { listSaleVariants } from '../catalog/index.ts';
import { orderCost } from '../inventory/index.ts';
import { userNames } from '../users/index.ts';
import { orderHistory, orderLines, orders } from './schema.ts';
import { isEditable, openSteps } from './steps.ts';

export async function listOrders(db: Database, state: OrderState, before?: number) {
    const older = before === undefined ? undefined : lt(orders.id, before);
    return readOrders(db, and(eq(orders.state, state), older), desc(orders.id));
}

export async function searchOrders(db: Database, typed: string, before?: number) {
    const digits = typed.replace(/^\+?0*/, '');
    if (!/^\d+$/.test(digits)) return [];
    const isNumber = sql`${orders.id}::text = ${digits}`;
    const hasPhone = sql`(strpos(${orders.phone}, ${digits}) > 0
        or right(${digits}, length(ltrim(${orders.phone}, '+0'))) = ltrim(${orders.phone}, '+0'))`;
    const wanted = before === undefined ? or(isNumber, hasPhone) : and(hasPhone, not(isNumber), lt(orders.id, before));
    return readOrders(db, wanted, desc(isNumber), desc(orders.id));
}

const isCreated = and(eq(orderHistory.orderNumber, orders.id), eq(orderHistory.kind, 'created'));

export async function findByCode(db: Database, code: string) {
    const [order] = await db
        .select({ id: orders.id, userId: orderHistory.userId, at: orderHistory.at })
        .from(orders)
        .innerJoin(orderHistory, isCreated)
        .where(eq(orders.code, code));
    if (!order) return null;
    const { id, userId, at } = order;
    return { id, by: (await userNames(db, [userId])).get(userId), at };
}

const listedColumns = {
    id: orders.id,
    kind: orders.kind,
    state: orders.state,
    phone: orders.phone,
    place: orders.place,
    price: orders.price,
    at: orderHistory.at,
};

export async function readOwed(db: Database, excluded: number[] = []) {
    const [owed] = await db
        .select({
            count: count(),
            amount: sql`coalesce(sum(${orders.price}), 0)`.mapWith(Number),
            proof: sql<string>`md5(coalesce(string_agg(${orders.id} || ':' || ${orders.version}, ',' order by ${orders.id}), ''))`,
            excluded: sql<number[]>`coalesce(array_agg(${orders.id}) filter (where ${isOneOf(excluded)}), '{}')`,
        })
        .from(orders)
        .where(eq(orders.state, 'delivered'));
    if (!owed) throw new Error('A count always gives one row');
    return owed;
}

export function isOneOf(ids: number[]) {
    return sql`${orders.id} = any(${sql.param(ids)}::int[])`;
}

export async function sumSales(db: Database, from: Date, before?: Date) {
    return db
        .select({
            userId: orderHistory.userId,
            sales: sum(orders.price).mapWith(Number),
            profit: sum(sql`${orders.price} - ${orderCost(db, orders.id)}`).mapWith(Number),
            orders: count(),
        })
        .from(orders)
        .innerJoin(orderHistory, isCreated)
        .where(and(ne(orders.state, 'cancelled'), gte(orderHistory.at, from), before && lt(orderHistory.at, before)))
        .groupBy(orderHistory.userId);
}

async function readOrders(db: Database, wanted: SQL | undefined, ...order: SQL[]) {
    return db
        .select({
            ...listedColumns,
            total: sql`${orders.price} + ${orders.deliveryFee}`.mapWith(Number),
        })
        .from(orders)
        .innerJoin(orderHistory, isCreated)
        .where(wanted)
        .orderBy(...order)
        .limit(pageSize);
}

export async function countOrders(db: Database): Promise<Partial<Record<OrderState, number>>> {
    const rows = await db.select({ state: orders.state, count: count() }).from(orders).groupBy(orders.state);
    return Object.fromEntries(rows.map((row) => [row.state, row.count]));
}

export async function getOrder(db: Database, id: number, role: Role) {
    const [found] = await db
        .select({ order: orders, cost: orderCost(db, orders.id) })
        .from(orders)
        .where(eq(orders.id, id));
    if (!found) throw new AppError('not_found');
    const { order, cost } = found;
    const { version, kind, state, phone, place, price, deliveryFee } = order;
    const lines = await addPictures(db, await listLines(db, id));
    const goods = goodsPrice(lines);
    const seesProfit = role === 'main' && state !== 'cancelled';
    return {
        id,
        version,
        kind,
        state,
        steps: await openSteps(db, order, role),
        editable: isEditable(order),
        phone,
        place,
        lines,
        goods,
        discount: goods - price,
        deliveryFee,
        total: price + deliveryFee,
        history: await listHistory(db, id),
        ...(seesProfit && { cost, profit: price - cost }),
    };
}

export async function listLines(db: Database, orderNumber: number) {
    const { variantId, name, label, price, quantity } = orderLines;
    return db
        .select({ variantId, name, label, price, quantity })
        .from(orderLines)
        .where(and(eq(orderLines.orderNumber, orderNumber), gt(quantity, 0)))
        .orderBy(asc(orderLines.id));
}

async function addPictures(db: Database, lines: Awaited<ReturnType<typeof listLines>>) {
    const variants = await listSaleVariants(
        db,
        lines.map((line) => line.variantId),
    );
    const pictures = new Map(variants.map(({ id, picture }) => [id, picture]));
    return lines.map((line) => ({ ...line, picture: pictures.get(line.variantId) ?? '' }));
}

async function listHistory(db: Database, orderNumber: number) {
    const { id, kind, oldPrice, newPrice, userId, at } = orderHistory;
    const rows = await db
        .select({ id, kind, oldPrice, newPrice, userId, at })
        .from(orderHistory)
        .where(eq(orderHistory.orderNumber, orderNumber))
        .orderBy(desc(orderHistory.id));
    const names = await userNames(
        db,
        rows.map((row) => row.userId),
    );
    return rows.map(({ userId: by, ...row }) => ({ ...row, by: names.get(by) }));
}
