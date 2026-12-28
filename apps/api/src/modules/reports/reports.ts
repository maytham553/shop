import type { Database } from '../../db/index.ts';
import { listSaleVariants } from '../catalog/index.ts';
import { listLosses, listLowVariants } from '../inventory/index.ts';
import { amountOwed, listSales } from '../orders/index.ts';
import { getPeriodStarts } from '../settings/index.ts';
import { userNames } from '../users/index.ts';

type Sale = Awaited<ReturnType<typeof listSales>>[number];
type Loss = Awaited<ReturnType<typeof listLosses>>[number];

export async function getReport(db: Database) {
    return db.transaction(
        async (tx) => {
            const starts = await getPeriodStarts(tx);
            const isToday = ({ at }: { at: Date }) => at >= starts.today;
            const sales = await listSales(tx, starts.month);
            const losses = await listLosses(tx, starts.month);
            const salesToday = sales.filter(isToday);
            return {
                today: summarize(salesToday, losses.filter(isToday)),
                month: summarize(sales, losses),
                owed: await amountOwed(tx),
                staff: await listStaff(tx, salesToday, sales),
                low: await listLow(tx),
            };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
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

async function listStaff(db: Database, today: Sale[], month: Sale[]) {
    const ids = [...new Set(month.map(({ userId }) => userId))];
    const names = await userNames(db, ids);
    return ids
        .map((id) => ({
            id,
            name: names.get(id),
            today: totalOf(today.filter(({ userId }) => userId === id)),
            month: totalOf(month.filter(({ userId }) => userId === id)),
        }))
        .sort((a, b) => b.month - a.month);
}

async function listLow(db: Database) {
    const variants = await listSaleVariants(db, await listLowVariants(db));
    return variants
        .filter(({ deleted }) => !deleted)
        .sort((a, b) => a.left - b.left)
        .map(({ id, productId, name, label, picture, left }) => ({ id, productId, name, label, picture, left }));
}
