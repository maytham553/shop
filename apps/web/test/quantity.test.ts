import { expect, it } from 'vitest';
import { parseQuantity } from '../src/admin/amount-text.ts';

it.each([
    ['', null],
    ['0', 0],
    ['٢٥', 25],
    ['100000', 100_000],
    ['100001', undefined],
    ['-1', undefined],
    ['1.5', undefined],
    ['five', undefined],
])('reads the quantity "%s" as %s', (typed, expected) => {
    expect(parseQuantity(typed)).toBe(expected);
});
