import { cartLimits, newOrderCode, readCartItems, readCartLink, writeCartItems, writeCartLink } from '@shop/contracts';
import { describe, expect, it } from 'vitest';

const code = 'k7x2m9q4t8wz';
const largestId = 2_147_483_647;

function read(query: string) {
    return readCartLink(new URLSearchParams(query));
}

function manyLines(count: number) {
    return Array.from({ length: count }, (_, index) => ({ variantId: largestId - index, quantity: cartLimits.pieces }));
}

const shortItems = Array.from({ length: 31 }, (_, index) => `${String(index + 1)}x1`).join(',');

describe('the cart link', () => {
    it('has the agreed form, whatever the order of the products', () => {
        const lines = [
            { variantId: 61, quantity: 1 },
            { variantId: 57, quantity: 2 },
        ];
        expect(writeCartLink({ code, lines })).toBe('c=k7x2m9q4t8wz&i=57x2,61x1');
        expect(read('c=k7x2m9q4t8wz&i=57x2,61x1')).toEqual({ code, lines: lines.toReversed() });
    });

    it('is accepted for the largest cart, also when the address is encoded and has other parameters', () => {
        const cart = { code: newOrderCode(), lines: manyLines(cartLimits.variants).toReversed() };
        const link = writeCartLink(cart);
        expect(read(link)).toEqual(cart);
        expect(read(`fbclid=x&${link.replaceAll(',', '%2C')}&c2=1`)).toEqual(cart);
    });

    it.each([
        ['nothing', ''],
        ['no code', 'i=57x2'],
        ['no products', `c=${code}`],
        ['empty products', `c=${code}&i=`],
        ['two codes', `c=${code}&c=${code}&i=57x2`],
        ['products twice', `c=${code}&i=57x2&i=61x1`],
        ['a short code', 'c=k7x2&i=57x2'],
        ['a code with other letters', 'c=K7X2M9Q4T8WZ&i=57x2'],
        ['a code with a line after it', `c=${code}%0A&i=57x2`],
        ['a variant twice', `c=${code}&i=57x2,57x1`],
        ['the same variant written differently', `c=${code}&i=57x2,057x1`],
        ['no pieces', `c=${code}&i=57x0`],
        ['too many pieces', `c=${code}&i=57x21`],
        ['a variant 0', `c=${code}&i=0x1`],
        ['an id that is too large', `c=${code}&i=2147483648x1`],
        ['a negative number', `c=${code}&i=-57x1`],
        ['a fraction', `c=${code}&i=57x1.5`],
        ['an exponent', `c=${code}&i=1e3x1`],
        ['other digits', `c=${code}&i=٥٧x1`],
        ['a space', `c=${code}&i=57x1,+61x1`],
        ['a comma at the end', `c=${code}&i=57x1,`],
        ['another shape', `c=${code}&i=57`],
        ['too many variants', `c=${code}&i=${writeCartItems(manyLines(cartLimits.variants + 1))}`],
        ['31 short variants', `c=${code}&i=${shortItems}`],
        ['a very long text', `c=${code}&i=${'1'.repeat(1_000_000)}`],
        ['broken encoding', 'c=%E0%A4%A&i=%'],
    ])('is refused with %s', (_, query) => {
        expect(read(query)).toBeNull();
    });

    it('reads products alone, as they are saved on the device', () => {
        expect(readCartItems('57x2')).toEqual([{ variantId: 57, quantity: 2 }]);
        expect(readCartItems('')).toBeNull();
    });
});
