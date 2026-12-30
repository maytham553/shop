import { randomUUID } from 'node:crypto';
import type { Database } from '../src/db/index.ts';
import { addExpense, cancelExpense } from '../src/modules/expenses/expenses.ts';

const samples = [
    { reason: 'راتب علي', amount: 500_000, daysAgo: 35 },
    { reason: 'إيجار المحل', amount: 5_000_000, daysAgo: 30, wrong: true },
    { reason: 'إيجار المحل', amount: 500_000, daysAgo: 30 },
    { reason: 'ورق طباعة', amount: 50_000, daysAgo: 8 },
    { reason: 'ماء', amount: 5000, daysAgo: 0 },
];

export async function addExpenses(db: Database, userId: number) {
    for (const { reason, amount, daysAgo, wrong } of samples) {
        const paidOn = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const { id } = await addExpense(db, { code: randomUUID(), currency: 'IQD', amount, reason, paidOn }, userId);
        if (wrong) await cancelExpense(db, id, userId);
    }
}
