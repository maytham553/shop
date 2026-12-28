import type { Owed } from './load.ts';

export function countSelected(
    { count, amount, gone }: Pick<Owed, 'count' | 'amount' | 'gone'>,
    unselected: ReadonlyMap<number, number>,
) {
    const unpaid = [...unselected].filter(([id]) => !gone.has(id));
    return {
        count: count - unpaid.length,
        amount: unpaid.reduce((sum, [, price]) => sum - price, amount),
    };
}
