import type { CartLine } from '@shop/contracts';
import type { Order, SaleVariant } from './load.ts';

export interface DraftLine {
    variant: SaleVariant;
    quantity: number;
    asked: number;
    oldPrice: number | null;
}

export function withHeldPieces(held: Order['lines'], variant: SaleVariant): SaleVariant {
    const line = held.find(({ variantId }) => variantId === variant.id);
    if (!line) return variant;
    const { name, label, price, quantity } = line;
    const left = variant.deleted ? quantity : variant.left + quantity;
    return { ...variant, name, label, price, left, deleted: false };
}

export function savedLines(held: Order['lines'], variants: SaleVariant[]) {
    return held.flatMap(({ variantId, quantity }): DraftLine[] => {
        const variant = variants.find(({ id }) => id === variantId);
        return variant ? [{ variant: withHeldPieces(held, variant), quantity, asked: 0, oldPrice: null }] : [];
    });
}

export function canSell({ variant }: DraftLine) {
    return !variant.deleted && variant.left > 0;
}

export function linesToSend(lines: DraftLine[]) {
    return lines
        .filter(canSell)
        .map(({ variant, quantity }) => ({ variantId: variant.id, quantity, price: variant.price }));
}

export function linkLines(asked: CartLine[], variants: SaleVariant[]) {
    const lines = asked.flatMap(({ variantId, quantity }): DraftLine[] => {
        const variant = variants.find(({ id }) => id === variantId);
        if (!variant) return [];
        const available = variant.left > 0 ? Math.min(quantity, variant.left) : quantity;
        return [{ variant, quantity: available, asked: quantity, oldPrice: null }];
    });
    return lines.length === asked.length ? lines : null;
}

export function piecesOf(lines: DraftLine[], variantId: number) {
    const line = lines.find(({ variant }) => variant.id === variantId);
    return line && canSell(line) ? line.quantity : 0;
}

export function addVariant(lines: DraftLine[], variant: SaleVariant) {
    const isKnown = lines.some((line) => line.variant.id === variant.id);
    if (!isKnown) return variant.left > 0 ? [...lines, { variant, quantity: 1, asked: 0, oldPrice: null }] : lines;
    const pieces = piecesOf(lines, variant.id);
    const quantity = Math.max(pieces, Math.min(pieces + 1, variant.left));
    return refreshLines(changeQuantity(lines, variant.id, quantity), [variant]);
}

export function changeQuantity(lines: DraftLine[], variantId: number, quantity: number) {
    return lines
        .map((line) => (line.variant.id === variantId ? { ...line, quantity } : line))
        .filter((line) => line.quantity > 0);
}

export function refreshLines(lines: DraftLine[], variants: SaleVariant[]) {
    return lines.map((line) => {
        const variant = variants.find(({ id }) => id === line.variant.id);
        if (!variant) return line;
        const samePrice = variant.price === line.variant.price;
        return { ...line, variant, oldPrice: samePrice ? line.oldPrice : line.variant.price };
    });
}

export function priceAfter(goods: number, discount: number | null) {
    return discount === null || discount > goods ? null : goods - discount;
}
