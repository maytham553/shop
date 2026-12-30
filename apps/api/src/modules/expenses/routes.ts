import { expensePageSchema, idParamSchema, newExpenseSchema } from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { addExpense, cancelExpense, listExpenses } from './expenses.ts';

export function mainExpenseRoutes(db: Database) {
    return new Hono()
        .get(
            '/',
            defineHandler({ query: expensePageSchema })(async (_c, { query }) => ({
                expenses: await listExpenses(db, query.before),
            })),
        )
        .post(
            '/',
            defineHandler({ json: newExpenseSchema })(async (c, { json }) => ({
                expense: await addExpense(db, json, c.var.user.id),
            })),
        )
        .post(
            '/:id/cancel',
            defineHandler({ param: idParamSchema })(async (c, { param }) => ({
                expense: await cancelExpense(db, param.id, c.var.user.id),
            })),
        );
}
