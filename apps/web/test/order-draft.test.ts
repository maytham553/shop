import { expect, it } from 'vitest';
import { addVariant, changeQuantity, priceAfter, refreshLines } from '../src/admin/orders/draft.ts';

const watch = {
    id: 1,
    productId: 1,
    name: 'Watch',
    label: 'Black',
    price: 100,
    picture: '',
    deleted: false,
    left: 2,
};

it('adds one more piece each time, up to what is left', () => {
    const quantities = [1, 2, 3].map((times) => {
        let lines = addVariant([], watch);
        for (let index = 1; index < times; index += 1) lines = addVariant(lines, watch);
        return lines.map(({ quantity }) => quantity);
    });
    expect(quantities).toEqual([[1], [2], [2]]);
    expect(addVariant([], { ...watch, left: 0 })).toEqual([]);
});

it('removes a line at zero', () => {
    expect(changeQuantity(addVariant([], watch), 1, 0)).toEqual([]);
});

it('remembers the price that was shown when a new one arrives', () => {
    const lines = refreshLines(addVariant([], watch), [{ ...watch, price: 120 }]);
    expect(lines).toMatchObject([{ oldPrice: 100, variant: { price: 120 } }]);
    expect(refreshLines(lines, [{ ...watch, price: 120, left: 1 }])).toMatchObject([
        { oldPrice: 100, variant: { left: 1 } },
    ]);
});

it('keeps the discount, and asks for a price when the discount is more than the goods', () => {
    expect(priceAfter(100, 20)).toBe(80);
    expect(priceAfter(20, 20)).toBe(0);
    expect(priceAfter(10, 20)).toBeNull();
    expect(priceAfter(100, null)).toBeNull();
});
