import { describe, expect, it } from 'vitest';
import { amountText, parseAmount } from '../src/admin/amount-text.ts';
import { currencySymbol, formatMoney } from '../src/shared/money.tsx';

const dinar = { currency: 'IQD', currencyDecimals: 0 };
const dollar = { currency: 'USD', currencyDecimals: 2 };
const kuwaitiDinar = { currency: 'KWD', currencyDecimals: 3 };

function visible(text: string) {
    return text.replace(/[\u200e\u200f]/g, '').replace(/\u00a0/g, ' ');
}

describe('showing money', () => {
    it.each([
        [96_000, dinar, 'IQD 96,000', '96,000 د.ع.'],
        [1999, dollar, '$19.99', '19.99 US$'],
        [1250, kuwaitiDinar, 'KWD 1.250', '1.250 د.ك.'],
    ])('shows %s', (amount, currency, english, arabic) => {
        expect(visible(formatMoney(amount, 'en', currency))).toBe(english);
        expect(visible(formatMoney(amount, 'ar', currency))).toBe(arabic);
    });

    it.each([
        [-96_000, dinar, '-96,000'],
        [-1999, dollar, '-19.99'],
    ])('shows %s without its currency, for a table that names it once', (amount, currency, shown) => {
        expect(visible(formatMoney(amount, 'en', currency, 'decimal'))).toBe(shown);
        expect(visible(formatMoney(amount, 'ar', currency, 'decimal'))).toBe(shown);
    });

    it('uses the given decimals, because browsers disagree about the dinar', () => {
        expect(visible(formatMoney(5, 'en', { currency: 'IQD', currencyDecimals: 3 }))).toBe('IQD 0.005');
        expect(visible(currencySymbol('ar', dinar))).toBe('د.ع.');
    });
});

describe('reading an amount', () => {
    it.each([
        ['', 0, null],
        ['85000', 0, 85_000],
        ['96,000', 0, 96_000],
        ['1,234,567', 0, 1_234_567],
        ['٩٦٬٠٠٠', 0, 96_000],
        ['۹۶۰۰۰', 0, 96_000],
        ['\u200f96 000', 0, 96_000],
        ['', 2, null],
        ['19', 2, 1900],
        ['19.', 2, 1900],
        ['19.9', 2, 1990],
        ['19.99', 2, 1999],
        ['.5', 2, 50],
        ['1,50', 2, 150],
        ['١٩٫٩٩', 2, 1999],
        ['1.250', 3, 1250],
        ['1,25', 3, 1250],
        ['0.005', 3, 5],
    ])('reads "%s" with %s decimals as %s', (text, decimals, amount) => {
        expect(parseAmount(text, decimals)).toBe(amount);
    });

    it.each([
        ['85,0000', 0],
        ['12,5', 0],
        ['12.5', 0],
        ['12.', 0],
        ['-5', 0],
        ['5a', 0],
        ['99999999999999999', 0],
        ['1,500', 2],
        ['1,234.50', 2],
        ['1,234,567', 2],
        ['19.999', 2],
        ['1.2.3', 2],
        ['.', 2],
        ['-5', 2],
        ['1,250', 3],
        ['1,250.000', 3],
        ['1.2500', 3],
    ])('does not guess "%s" with %s decimals', (text, decimals) => {
        expect(parseAmount(text, decimals)).toBeUndefined();
    });

    it('ends as an error when 1,500 is typed in dollars', () => {
        const steps = ['1', '1,', '1,5', '1,50', '1,500'].map((text) => parseAmount(text, 2));
        expect(steps).toEqual([100, 100, 150, 150, undefined]);
    });

    it('never moves the point while an amount is deleted', () => {
        const steps = ['12500.00', '12500.0', '12500.', '12500', '1250', '125', '12', '1', ''];
        const amounts = [1_250_000, 1_250_000, 1_250_000, 1_250_000, 125_000, 12_500, 1200, 100, null];
        expect(steps.map((text) => parseAmount(text, 2))).toEqual(amounts);
    });
});

describe('writing an amount in the field', () => {
    it.each([
        [null, 2, '', ''],
        [0, 0, '0', '0'],
        [85_000, 0, '85000', '85,000'],
        [123_456_750, 2, '1234567.50', '1,234,567.50'],
        [1_250_000, 3, '1250.000', '1,250.000'],
        [5, 3, '0.005', '0.005'],
    ])('writes %s with %s decimals as "%s" with focus and "%s" without', (amount, decimals, plain, grouped) => {
        expect(amountText(amount, decimals, false)).toBe(plain);
        expect(amountText(amount, decimals, true)).toBe(grouped);
        expect(parseAmount(plain, decimals)).toBe(amount);
    });
});
