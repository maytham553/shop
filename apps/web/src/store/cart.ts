import {
    cartLimits,
    newOrderCode,
    readCartItems,
    readCartLink,
    writeCartItems,
    writeCartLink,
    type CartLine,
} from '@shop/contracts';

const cartKey = 'cart';
const sentKey = 'cart-sent';

function readSaved(key: string) {
    try {
        return localStorage.getItem(key) ?? '';
    } catch {
        return '';
    }
}

function save(key: string, text: string) {
    try {
        localStorage.setItem(key, text);
    } catch {
        return false;
    }
    // The browser tells only the other tabs about a change.
    dispatchEvent(new Event('storage'));
    return true;
}

export const cartText = () => readSaved(cartKey);
export const isCartSent = () => readSaved(sentKey) !== '';

export function parseCart(text: string) {
    return readCartItems(text) ?? [];
}

export function subscribeToCart(onChange: () => void) {
    addEventListener('storage', onChange);
    addEventListener('pageshow', onChange);
    return () => {
        removeEventListener('storage', onChange);
        removeEventListener('pageshow', onChange);
    };
}

export function clearCart() {
    save(sentKey, '');
    save(cartKey, '');
}

export function changeQuantity(variantId: number, quantity: number) {
    const others = parseCart(cartText()).filter((line) => line.variantId !== variantId);
    const lines = quantity > 0 ? [...others, { variantId, quantity }] : others;
    if (lines.length === 0) clearCart();
    else save(cartKey, writeCartItems(lines));
}

interface Variant {
    id: number;
    left: number;
}

export function canAdd(lines: CartLine[], { id, left }: Variant) {
    const line = lines.find(({ variantId }) => variantId === id);
    return line ? line.quantity < left : left > 0 && lines.length < cartLimits.variants;
}

export function addToCart(variant: Variant) {
    const lines = parseCart(cartText());
    if (!canAdd(lines, variant)) return true;
    const quantity = (lines.find(({ variantId }) => variantId === variant.id)?.quantity ?? 0) + 1;
    const others = lines.filter(({ variantId }) => variantId !== variant.id);
    return save(cartKey, writeCartItems([...others, { variantId: variant.id, quantity }]));
}

export function linkToSend(lines: CartLine[]) {
    const sent = readCartLink(new URLSearchParams(readSaved(sentKey)));
    const isSameCart = sent && writeCartItems(sent.lines) === writeCartItems(lines);
    const link = writeCartLink({ code: isSameCart ? sent.code : newOrderCode(), lines });
    save(sentKey, link);
    return link;
}

export function showCartCount(lines: CartLine[]) {
    const count = document.getElementById('cart-count');
    if (!count) return;
    const pieces = lines.reduce((total, { quantity }) => total + quantity, 0);
    count.textContent = String(pieces);
    count.hidden = pieces === 0;
}
