import { cartLimits, readCartLink, type CartLine } from '@shop/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    addToCart,
    canAdd,
    cartText,
    changeQuantity,
    clearCart,
    isCartSent,
    linkToSend,
    parseCart,
    subscribeToCart,
} from '../src/store/cart.ts';

let device: Map<string, string>;

beforeEach(() => {
    device = new Map();
    const page = new EventTarget();
    vi.stubGlobal('localStorage', {
        getItem: (key: string) => device.get(key) ?? null,
        setItem: (key: string, text: string) => device.set(key, text),
    });
    vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
    vi.stubGlobal('dispatchEvent', page.dispatchEvent.bind(page));
});

const cart = () => parseCart(cartText());
const send = (lines: CartLine[] = cart()) => readCartLink(new URLSearchParams(linkToSend(lines)))?.code;

describe('adding', () => {
    it('adds a piece of the same variant up to what is left', () => {
        const variant = { id: 57, left: 2 };
        for (let press = 0; press < 4; press += 1) expect(addToCart(variant)).toBe(true);
        expect(cart()).toEqual([{ variantId: 57, quantity: 2 }]);
        expect(canAdd(cart(), variant)).toBe(false);
    });

    it('takes 30 variants, and still more pieces of one that is there', () => {
        for (let id = 1; id <= cartLimits.variants + 1; id += 1) addToCart({ id, left: 5 });
        expect(cart()).toHaveLength(cartLimits.variants);
        expect(canAdd(cart(), { id: 31, left: 5 })).toBe(false);
        expect(canAdd(cart(), { id: 30, left: 5 })).toBe(true);
    });

    it('does not add what is sold out', () => {
        addToCart({ id: 57, left: 0 });
        expect(cart()).toEqual([]);
    });

    it('keeps what another tab added', () => {
        addToCart({ id: 57, left: 5 });
        device.set('cart', '57x1,61x3');
        addToCart({ id: 57, left: 5 });
        expect(cartText()).toBe('57x2,61x3');
    });

    it('tells the page about the change', () => {
        const onChange = vi.fn();
        subscribeToCart(onChange);
        addToCart({ id: 57, left: 5 });
        expect(onChange).toHaveBeenCalledOnce();
    });
});

describe('a device that does not help', () => {
    it.each(['', 'null', '{"57":1}', '57x99', '57x1,57x2', 'x'.repeat(10_000)])(
        'reads the broken value "%s" as an empty cart that still works',
        (text) => {
            device.set('cart', text);
            device.set('cart-sent', text);
            expect(cart()).toEqual([]);
            addToCart({ id: 57, left: 5 });
            expect(cart()).toEqual([{ variantId: 57, quantity: 1 }]);
            expect(send()).toMatch(/^[a-z\d]{12}$/);
        },
    );

    it('says that nothing was saved when storage is turned off', () => {
        const refuse = () => {
            throw new Error('SecurityError');
        };
        vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
        expect(cart()).toEqual([]);
        expect(addToCart({ id: 57, left: 5 })).toBe(false);
    });
});

describe('the cart code', () => {
    beforeEach(() => {
        device.set('cart', '57x2,61x1');
    });

    it('stays the same while the cart is the same', () => {
        expect(isCartSent()).toBe(false);
        const first = send();
        expect(isCartSent()).toBe(true);
        expect(send()).toBe(first);
    });

    it('stays the same when a change is undone before WhatsApp opens again', () => {
        const first = send();
        changeQuantity(57, 3);
        changeQuantity(57, 2);
        changeQuantity(61, 0);
        addToCart({ id: 61, left: 5 });
        expect(send()).toBe(first);
    });

    it('changes when the cart changed', () => {
        const first = send();
        changeQuantity(57, 3);
        const second = send();
        changeQuantity(57, 2);
        expect(new Set([first, second, send()]).size).toBe(3);
    });

    it('changes when a product sold out since, although the saved cart is the same', () => {
        const first = send();
        expect(send([{ variantId: 57, quantity: 2 }])).not.toBe(first);
    });

    it('compares the pieces that are sent, not the saved ones', () => {
        device.set('cart', '57x5');
        const first = send([{ variantId: 57, quantity: 2 }]);
        expect(cartText()).toBe('57x5');
        changeQuantity(57, 2);
        expect(send()).toBe(first);
        changeQuantity(57, 5);
        expect(send()).not.toBe(first);
    });

    it.each([
        ['emptied', clearCart],
        [
            'left without products',
            () => {
                changeQuantity(57, 0);
                changeQuantity(61, 0);
            },
        ],
    ])('is new for the same products after the cart is %s', (_, empty) => {
        const first = send();
        empty();
        expect(isCartSent()).toBe(false);
        expect(cart()).toEqual([]);
        device.set('cart', '57x2,61x1');
        expect(send()).not.toBe(first);
    });
});
