import { pageSize, type NewExpense } from '@shop/contracts';
import { and, desc, eq, gte, isNull, lt, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { getSettings, lockCurrency } from '../settings/index.ts';
import { userNames } from '../users/index.ts';
import { expenses } from './schema.ts';

export async function addExpense(db: Database, { currency, ...expense }: NewExpense, userId: number) {
    return db.transaction(async (tx) => {
        await lockCurrency(tx, currency);
        const { timeZone } = await getSettings(tx);
        const today = dayOf(sql`now()`, timeZone);
        const { rows } = await tx.execute(sql`select where ${expense.paidOn}::date > ${today}`);
        if (rows.length > 0) throw new AppError('invalid_input');
        await tx
            .insert(expenses)
            .values({ ...expense, userId })
            .onConflictDoNothing();
        return findExpense(tx, eq(expenses.code, expense.code));
    });
}

export async function cancelExpense(db: Database, id: number, userId: number) {
    await db
        .update(expenses)
        .set({ cancelledBy: userId, cancelledAt: sql`now()` })
        .where(and(eq(expenses.id, id), isNull(expenses.cancelledAt)));
    return findExpense(db, eq(expenses.id, id));
}

export async function listExpenses(db: Database, before?: number) {
    return readExpenses(db, before === undefined ? undefined : lt(expenses.id, before));
}

export async function sumExpenses(db: Database, timeZone: string, from: Date, before?: Date) {
    const startsOn = (moment: Date) => dayOf(sql`${moment}::timestamptz`, timeZone);
    const [paid] = await db
        .select({ amount: sql`coalesce(sum(${expenses.amount}), 0)`.mapWith(Number) })
        .from(expenses)
        .where(
            and(
                isNull(expenses.cancelledAt),
                gte(expenses.paidOn, startsOn(from)),
                before && lt(expenses.paidOn, startsOn(before)),
            ),
        );
    return paid?.amount ?? 0;
}

function dayOf(moment: SQL, timeZone: string) {
    return sql`(${moment} at time zone ${timeZone})::date`;
}

async function findExpense(db: Database, wanted: SQL) {
    const [expense] = await readExpenses(db, wanted);
    if (!expense) throw new AppError('not_found');
    return expense;
}

async function readExpenses(db: Database, wanted: SQL | undefined) {
    const { id, amount, reason, paidOn, userId, cancelledBy, cancelledAt } = expenses;
    const rows = await db
        .select({ id, amount, reason, paidOn, userId, cancelledBy, cancelledAt })
        .from(expenses)
        .where(wanted)
        .orderBy(desc(id))
        .limit(pageSize);
    const names = await userNames(
        db,
        rows.flatMap((row) => [row.userId, row.cancelledBy ?? row.userId]),
    );
    return rows.map(({ userId: by, cancelledBy: canceller, ...row }) => ({
        ...row,
        by: names.get(by),
        cancelledBy: names.get(canceller ?? 0),
    }));
}
