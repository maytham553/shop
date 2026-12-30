import type { LowPage } from '@shop/contracts';
import type { Database } from '../../db/index.ts';
import { countLow, listLow } from '../catalog/index.ts';
import { sumExpenses } from '../expenses/index.ts';
import { sumLosses } from '../inventory/index.ts';
import { readOwed, sumSales } from '../orders/index.ts';
import { getPeriodStarts, getSettings } from '../settings/index.ts';
import { userNames } from '../users/index.ts';

type Sales = Awaited<ReturnType<typeof sumSales>>;

const oneMoment = { isolationLevel: 'repeatable read', accessMode: 'read only' } as const;

export async function getReport(db: Database) {
    return db.transaction(async (tx) => {
        const { timeZone } = await getSettings(tx);
        const starts = await getPeriodStarts(tx);
        const today = await readPeriod(tx, timeZone, starts.today);
        const month = await readPeriod(tx, timeZone, starts.month);
        const lastMonth = await readPeriod(tx, timeZone, starts.lastMonth, starts.month);
        const year = await readPeriod(tx, timeZone, starts.year);
        const lastYear = await readPeriod(tx, timeZone, starts.lastYear, starts.year);
        return {
            today: today.sums,
            month: month.sums,
            lastMonth: lastMonth.sums,
            year: year.sums,
            lastYear: lastYear.sums,
            owed: (await readOwed(tx)).amount,
            staff: await listStaff(tx, today.staff, month.staff, lastMonth.staff),
            low: { count: await countLow(tx), first: await listLow(tx) },
        };
    }, oneMoment);
}

async function readPeriod(tx: Database, timeZone: string, from: Date, before?: Date) {
    const staff = await sumSales(tx, from, before);
    const sold = addUp(staff);
    const losses = await sumLosses(tx, from, before);
    const expenses = await sumExpenses(tx, timeZone, from, before);
    return { staff, sums: { ...sold, losses, expenses, net: sold.profit - losses - expenses } };
}

export async function getNextLow(db: Database, last: LowPage) {
    return db.transaction((tx) => listLow(tx, last), oneMoment);
}

function addUp(staff: Sales) {
    const total = (key: 'sales' | 'profit' | 'orders') => staff.reduce((sum, person) => sum + person[key], 0);
    return { sales: total('sales'), profit: total('profit'), orders: total('orders') };
}

async function listStaff(db: Database, today: Sales, month: Sales, lastMonth: Sales) {
    const ids = [...new Set([...month, ...lastMonth].map(({ userId }) => userId))];
    const names = await userNames(db, ids);
    const soldBy = (id: number, staff: Sales) => staff.find(({ userId }) => userId === id)?.sales ?? 0;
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
