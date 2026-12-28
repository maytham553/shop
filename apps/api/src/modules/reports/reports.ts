import type { Database } from '../../db/index.ts';
import { listSaleVariants } from '../catalog/index.ts';
import { listLosses, listLowVariants } from '../inventory/index.ts';
import { listSales, readOwed } from '../orders/index.ts';
import { getPeriodStarts } from '../settings/index.ts';
import { userNames } from '../users/index.ts';

type Sale = Awaited<ReturnType<typeof listSales>>[number];
type Starts = Awaited<ReturnType<typeof getPeriodStarts>>;
type Loss = Awaited<ReturnType<typeof listLosses>>[number];

export async function getReport(db: Database) {
    return db.transaction(
        async (tx) => {
            const starts = await getPeriodStarts(tx);
            const sales = splitByPeriod(await listSales(tx, starts.lastMonth), starts);
            const losses = splitByPeriod(await listLosses(tx, starts.lastMonth), starts);
            return {
                today: summarize(sales.today, losses.today),
                month: summarize(sales.month, losses.month),
                lastMonth: summarize(sales.lastMonth, losses.lastMonth),
                owed: (await readOwed(tx)).amount,
                staff: await listStaff(tx, sales),
                low: await listLow(tx),
            };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
}

function splitByPeriod<Row extends { at: Date }>(rows: Row[], starts: Starts): Record<keyof Starts, Row[]> {
    return {
        today: rows.filter(({ at }) => at >= starts.today),
        month: rows.filter(({ at }) => at >= starts.month),
        lastMonth: rows.filter(({ at }) => at < starts.month),
    };
}

function summarize(sales: Sale[], losses: Loss[]) {
    return {
        sales: totalOf(sales),
        profit: sales.reduce((total, { profit }) => total + profit, 0),
        orders: sales.length,
        losses: losses.reduce((total, { cost }) => total + cost, 0),
    };
}

function totalOf(sales: Sale[]) {
    return sales.reduce((total, { price }) => total + price, 0);
}

async function listStaff(db: Database, { today, month, lastMonth }: Record<keyof Starts, Sale[]>) {
    const ids = [...new Set([...month, ...lastMonth].map(({ userId }) => userId))];
    const names = await userNames(db, ids);
    const soldBy = (id: number, sales: Sale[]) => totalOf(sales.filter(({ userId }) => userId === id));
    return ids
        .map((id) => ({
            id,
            name: names.get(id),
            today: soldBy(id, today),
            month: soldBy(id, month),
            lastMonth: soldBy(id, lastMonth),
        }))
        .sort((a, b) => b.month - a.month || b.lastMonth - a.lastMonth);
}

async function listLow(db: Database) {
    const variants = await listSaleVariants(db, await listLowVariants(db));
    return variants
        .filter(({ deleted }) => !deleted)
        .sort((a, b) => a.left - b.left)
        .map(({ id, productId, name, label, picture, left }) => ({ id, productId, name, label, picture, left }));
}
