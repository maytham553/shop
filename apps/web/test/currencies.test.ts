import { expect, it } from 'vitest';
import { searchCurrencies } from '../src/admin/settings/currencies.ts';

const all = [
    { code: 'IQD', decimals: 0 },
    { code: 'KWD', decimals: 3 },
    { code: 'USD', decimals: 2 },
];

it.each([
    ['', ['IQD', 'KWD', 'USD']],
    ['kwd', ['KWD']],
    ['dinar', ['IQD', 'KWD']],
    ['دينار عراقي', ['IQD']],
    ['الدولار', ['USD']],
    ['xyz', []],
])('finds "%s"', (typed, codes) => {
    expect(searchCurrencies(all, typed, 'ar').map(({ code }) => code)).toEqual(codes);
});
