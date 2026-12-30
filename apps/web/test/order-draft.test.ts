import { goodsPrice } from '@shop/contracts';
import { expect, it } from 'vitest';
import {
    addVariant,
    allPriced,
    canAdd,
    changeQuantity,
    linesToSend,
    linkLines,
    piecesOf,
    priceAfter,
    refreshLines,
    savedLines,
    typePrice,
    withHeldPieces,
    type DraftLine,
} from '../src/admin/orders/draft.ts';

const watch = {
    id: 1,
    productId: 1,
    kind: 'public' as const,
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

it('fills in a link with what is left, and remembers what was asked', () => {
    const cable = { ...watch, id: 2, left: 9 };
    const asked = [
        { variantId: 2, quantity: 3 },
        { variantId: 1, quantity: 4 },
    ];
    const lines = linkLines(asked, [watch, cable]) ?? [];
    expect(lines).toMatchObject([
        { variant: { id: 2 }, quantity: 3, asked: 3 },
        { variant: { id: 1 }, quantity: 2, asked: 4 },
    ]);
    expect(changeQuantity(lines, 1, 1)).toMatchObject([{ asked: 3 }, { quantity: 1, asked: 4 }]);
});

it('keeps the lines of a link that cannot be sold until the person removes them', () => {
    const asked = [1, 2, 3].map((variantId) => ({ variantId, quantity: 2 }));
    const variants = [watch, { ...watch, id: 2, left: 0 }, { ...watch, id: 3, deleted: true }];
    const lines = changeQuantity(linkLines(asked, variants) ?? [], 1, 1);
    expect(lines).toHaveLength(3);
    expect(linesToSend(lines)).toEqual([{ variantId: 1, quantity: 1, price: 100 }]);
});

it('keeps the discount when a line sells out, and when it is then removed', () => {
    const cable = { ...watch, id: 2, price: 30 };
    const priceOf = (lines: DraftLine[]) => {
        const sent = linesToSend(lines);
        return allPriced(sent) ? priceAfter(goodsPrice(sent), 20) : null;
    };
    const lines = addVariant(addVariant([], watch), cable);
    expect(priceOf(lines)).toBe(110);
    const refreshed = refreshLines(lines, [watch, { ...cable, left: 0 }]);
    expect(priceOf(refreshed)).toBe(80);
    expect(priceOf(changeQuantity(refreshed, 2, 0))).toBe(80);
});

it('starts from one piece when a sold-out product is back and is added again', () => {
    const lines = linkLines([{ variantId: 1, quantity: 2 }], [{ ...watch, left: 0 }]) ?? [];
    expect(piecesOf(lines, 1)).toBe(0);
    expect(linesToSend(addVariant(lines, { ...watch, left: 5 }))).toMatchObject([{ quantity: 1 }]);
});

it('refuses a whole link with a product that the shop never had', () => {
    const asked = [1, 99].map((variantId) => ({ variantId, quantity: 1 }));
    expect(linkLines(asked, [watch])).toBeNull();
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

it('lets a saved order keep its own pieces and prices', () => {
    const held = [{ variantId: 1, name: 'Old', label: 'Red', picture: '', price: 80, quantity: 3 }];
    const lines = savedLines(held, [{ ...watch, left: 0 }]);
    expect(linesToSend(lines)).toEqual([{ variantId: 1, quantity: 3, price: 80 }]);
    expect(lines[0]?.variant).toMatchObject({ name: 'Old', label: 'Red', left: 3 });
    expect(withHeldPieces(held, watch)).toMatchObject({ left: 5, price: 80 });
    expect(withHeldPieces(held, { ...watch, deleted: true })).toMatchObject({ left: 3, deleted: false });
    expect(withHeldPieces(held, { ...watch, id: 2, deleted: true })).toMatchObject({ left: 2, deleted: true });
});

it('gives a line of a saved order its old price when it is removed and added again', () => {
    const held = [{ variantId: 1, name: 'Old', label: '', picture: '', price: 80, quantity: 2 }];
    const removed = changeQuantity(savedLines(held, [watch]), 1, 0);
    expect(removed).toEqual([]);
    expect(linesToSend(addVariant(removed, withHeldPieces(held, watch)))).toEqual([
        { variantId: 1, quantity: 1, price: 80 },
    ]);
});

it('lets the last pieces of a saved order go down and up again, without a price change', () => {
    const held = [{ variantId: 1, name: 'Old', label: '', picture: '', price: 80, quantity: 2 }];
    const today = { ...watch, left: 0, price: 120 };
    const lowered = changeQuantity(savedLines(held, [today]), 1, 1);
    const raised = addVariant(lowered, withHeldPieces(held, today));
    expect(raised).toMatchObject([{ quantity: 2, oldPrice: null }]);
    expect(addVariant(raised, withHeldPieces(held, today))).toMatchObject([{ quantity: 2 }]);
    expect(refreshLines(raised, [withHeldPieces(held, today)])).toEqual(raised);
});

const repair = { ...watch, id: 7, kind: 'service' as const, name: 'Repair', label: '', price: null, left: null };

const amounts = (lines: DraftLine[], discount: number | null = 0) => {
    const sent = linesToSend(lines);
    const goods = allPriced(sent) ? goodsPrice(sent) : null;
    return { goods, price: goods === null ? null : priceAfter(goods, discount) };
};

it('keeps the typed price of a service when the lines are read again', () => {
    const lines = typePrice(addVariant(addVariant([], repair), watch), 7, 15_000);
    const refreshed = refreshLines(lines, [repair, { ...watch, left: 0 }]);
    expect(refreshed).toMatchObject([{ typedPrice: 15_000, oldPrice: null }, { variant: { left: 0 } }]);
    expect(linesToSend(refreshed)).toEqual([{ variantId: 7, quantity: 1, price: 15_000 }]);
});

it('keeps the new price of a service in a saved order when the lines are read again', () => {
    const held = [{ variantId: 7, name: 'Repair', label: '', picture: '', price: 15_000, quantity: 1 }];
    const saved = savedLines(held, [repair]);
    expect(linesToSend(saved)).toMatchObject([{ price: 15_000 }]);
    const refreshed = refreshLines(typePrice(saved, 7, 20_000), [withHeldPieces(held, repair)]);
    expect(refreshed).toMatchObject([{ oldPrice: null }]);
    expect(linesToSend(refreshed)).toMatchObject([{ price: 20_000 }]);
});

it('adds a service once, and changes its quantity only on its line', () => {
    const lines = typePrice(addVariant([], repair), 7, 15_000);
    expect(canAdd([], repair)).toBe(true);
    expect(canAdd(lines, repair)).toBe(false);
    expect(addVariant(lines, repair)).toEqual(lines);
    expect(linesToSend(changeQuantity(lines, 7, 20))).toEqual([{ variantId: 7, quantity: 20, price: 15_000 }]);
});

it('gives no sum while a service has no price, and keeps its line', () => {
    const lines = addVariant(addVariant([], repair), watch);
    expect(linesToSend(lines)).toMatchObject([{ variantId: 7, price: null }, { variantId: 1 }]);
    expect(amounts(lines)).toEqual({ goods: null, price: null });
    expect(amounts(typePrice(lines, 7, 0))).toEqual({ goods: 100, price: 100 });
});

it('keeps the discount when the price of a service changes, also through an empty price', () => {
    const lines = typePrice(addVariant(addVariant([], repair), { ...watch, price: 18_000 }), 7, 15_000);
    expect(amounts(lines, 3000).price).toBe(30_000);
    expect(amounts(typePrice(lines, 7, null), 3000).price).toBeNull();
    expect(amounts(typePrice(lines, 7, 20_000), 3000).price).toBe(35_000);
});

it('lets a deleted service of a saved order go down, not up', () => {
    const held = [{ variantId: 7, name: 'Repair', label: '', picture: '', price: 15_000, quantity: 2 }];
    const [line] = savedLines(held, [{ ...repair, deleted: true }]);
    expect(line?.variant).toMatchObject({ left: 2, deleted: false });
});
