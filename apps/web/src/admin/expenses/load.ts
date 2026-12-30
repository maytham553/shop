import { api } from '../../shared/api.ts';

export async function loadExpenses(before?: number) {
    const query = before === undefined ? {} : { before: String(before) };
    return (await (await api.api.main.expenses.$get({ query })).json()).expenses;
}

export type Expense = Awaited<ReturnType<typeof loadExpenses>>[number];
