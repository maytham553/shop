import { expect, it } from 'vitest';
import { countSelected } from '../src/admin/orders/selected.ts';

it('takes the unselected orders from the total, but not those that are no longer delivered', () => {
    const unselected = new Map([
        [1001, 300],
        [1002, 500],
    ]);
    const owed = { count: 4, amount: 2000 };
    expect(countSelected({ ...owed, gone: new Set() }, unselected)).toEqual({ count: 2, amount: 1200 });
    expect(countSelected({ ...owed, gone: new Set([1002]) }, unselected)).toEqual({ count: 3, amount: 1700 });
});
