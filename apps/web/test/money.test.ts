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

    it('uses the given decimals, because browsers disagree about the dinar', () => {
        expect(visible(formatMoney(5, 'en', { currency: 'IQD', currencyDecimals: 3 }))).toBe('IQD 0.005');
        expect(visible(currencySymbol('ar', dinar))).toBe('د.ع.');
    });
});

function typeKeys(keys: string, decimals: number) {
    let field = '';
    for (const key of keys) {
        if (parseAmount(field + key, decimals) !== undefined) field += key;
    }
    return parseAmount(field, decimals);
}

describe('typing an amount', () => {
    it.each([
        ['', 0, null],
        ['96000', 0, 96_000],
        ['85,0000', 0, 850_000],
        ['٩٦٬٠٠٠', 0, 96_000],
        ['۹۶۰۰۰', 0, 96_000],
        ['12.', 0, 12],
        ['.', 2, null],
        ['19.', 2, 1900],
        ['19.9', 2, 1990],
        ['19.99', 2, 1999],
        ['.5', 2, 50],
        ['1,500', 2, 150_000],
        ['1,500.5', 2, 150_050],
        ['1,50', 2, 150],
        ['19,', 2, 1900],
        ['1,234,567', 2, 123_456_700],
        ['١٩٫٩٩', 2, 1999],
        ['1.25', 3, 1250],
        ['0.005', 3, 5],
        ['1,250', 3, 1_250_000],
        ['0,250', 3, 250],
        ['\u200f96,000', 0, 96_000],
    ])('reads "%s" with %s decimals as %s, typed or pasted', (text, decimals, amount) => {
        expect(parseAmount(text, decimals)).toBe(amount);
        expect(typeKeys(text, decimals)).toBe(amount);
    });

    it.each([
        ['12.5', 0],
        ['19.999', 2],
        ['1.2.3', 2],
        ['-5', 2],
        ['-', 2],
        ['5a', 0],
        ['99999999999999999', 0],
    ])('refuses "%s" with %s decimals', (text, decimals) => {
        expect(parseAmount(text, decimals)).toBeUndefined();
    });

    it('does not read the digits after a refused point as more dinars', () => {
        expect(typeKeys('12.5', 0)).toBe(12);
    });

    it.each([
        [null, 2, ''],
        [85_000, 0, '85,000'],
        [123_450, 2, '1234.50'],
        [5, 3, '0.005'],
    ])('writes %s with %s decimals as "%s"', (amount, decimals, text) => {
        expect(amountText(amount, decimals)).toBe(text);
        expect(parseAmount(text, decimals)).toBe(amount);
    });

    it.each([
        [1_250_000, 0],
        [1_250_000, 2],
        [1_250_000, 3],
    ])('never moves the decimal point while %s with %s decimals is deleted', (amount, decimals) => {
        const text = amountText(amount, decimals);
        for (let length = text.length; length > 0; length--) {
            const left = text.slice(0, length);
            expect(parseAmount(left, decimals)).toBe(Math.round(Number(left.replaceAll(',', '')) * 10 ** decimals));
        }
    });
});
