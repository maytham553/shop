import type { LowPage } from '@shop/contracts';
import type { Database } from '../../db/index.ts';
import { countLow, listLow } from '../catalog/index.ts';
import { sumLosses } from '../inventory/index.ts';
import { readOwed, sumSales } from '../orders/index.ts';
import { getPeriodStarts } from '../settings/index.ts';
import { userNames } from '../users/index.ts';

type Sales = Awaited<ReturnType<typeof sumSales>>;

const oneMoment = { isolationLevel: 'repeatable read', accessMode: 'read only' } as const;

export async function getReport(db: Database) {
    return db.transaction(async (tx) => {
        const starts = await getPeriodStarts(tx);
        const today = await sumSales(tx, starts.today);
        const month = await sumSales(tx, starts.month);
        const lastMonth = await sumSales(tx, starts.lastMonth, starts.month);
        return {
            today: { ...addUp(today), losses: await sumLosses(tx, starts.today) },
            month: { ...addUp(month), losses: await sumLosses(tx, starts.month) },
            lastMonth: { ...addUp(lastMonth), losses: await sumLosses(tx, starts.lastMonth, starts.month) },
            owed: (await readOwed(tx)).amount,
            staff: await listStaff(tx, today, month, lastMonth),
            low: { count: await countLow(tx), first: await listLow(tx) },
        };
    }, oneMoment);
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
