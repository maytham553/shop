import { maxId } from './max-id.ts';
import { orderCodeShape } from './order-code.ts';

export interface CartLine {
    variantId: number;
    quantity: number;
}

export interface CartLink {
    code: string;
    lines: CartLine[];
}

export const cartLimits = { variants: 30, pieces: 20 } as const;

const longestItems = cartLimits.variants * `${String(maxId)}x${String(cartLimits.pieces)},`.length;

export function writeCartItems(lines: CartLine[]) {
    return lines
        .toSorted((a, b) => a.variantId - b.variantId)
        .map(({ variantId, quantity }) => `${String(variantId)}x${String(quantity)}`)
        .join(',');
}

export function readCartItems(items: string): CartLine[] | null {
    if (items.length > longestItems) return null;
    const lines = items.split(',').map((item) => {
        const [, variantId, quantity] = /^([1-9]\d*)x([1-9]\d*)$/.exec(item) ?? [];
        return { variantId: Number(variantId), quantity: Number(quantity) };
    });
    const isValid =
        lines.length <= cartLimits.variants &&
        lines.every(({ variantId, quantity }) => variantId <= maxId && quantity <= cartLimits.pieces) &&
        new Set(lines.map(({ variantId }) => variantId)).size === lines.length;
    return isValid ? lines : null;
}

export function writeCartLink({ code, lines }: CartLink) {
    return `c=${code}&i=${writeCartItems(lines)}`;
}

export function readCartLink(query: URLSearchParams): CartLink | null {
    const [code, ...otherCodes] = query.getAll('c');
    const [items, ...otherItems] = query.getAll('i');
    if (!code || !items || otherCodes.length > 0 || otherItems.length > 0) return null;
    const lines = readCartItems(items);
    return lines && orderCodeShape.test(code) ? { code, lines } : null;
}
