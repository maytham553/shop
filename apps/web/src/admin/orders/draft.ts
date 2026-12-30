import type { CartLine } from '@shop/contracts';
import type { Order, SaleVariant } from './load.ts';

export interface DraftLine {
    variant: SaleVariant;
    quantity: number;
    asked: number;
    typedPrice: number | null;
    oldPrice: number | null;
}

export function withHeldPieces(held: Order['lines'], variant: SaleVariant): SaleVariant {
    const line = held.find(({ variantId }) => variantId === variant.id);
    if (!line) return variant;
    const { name, label, price, quantity } = line;
    const left = variant.left === null ? null : variant.left + quantity;
    return { ...variant, name, label, price, left: variant.deleted ? quantity : left, deleted: false };
}

export function savedLines(held: Order['lines'], variants: SaleVariant[]) {
    return held.flatMap(({ variantId, quantity, price }): DraftLine[] => {
        const variant = variants.find(({ id }) => id === variantId);
        if (!variant) return [];
        return [{ variant: withHeldPieces(held, variant), quantity, asked: 0, typedPrice: price, oldPrice: null }];
    });
}

export function canSell({ variant }: DraftLine) {
    return !variant.deleted && variant.left !== 0;
}

export function priceOf({ variant, typedPrice }: DraftLine) {
    return variant.kind === 'service' ? typedPrice : variant.price;
}

export function linesToSend(lines: DraftLine[]) {
    return lines
        .filter(canSell)
        .map((line) => ({ variantId: line.variant.id, quantity: line.quantity, price: priceOf(line) }));
}

type LineToSend = ReturnType<typeof linesToSend>[number];
export type PricedLine = LineToSend & { price: number };

export function allPriced(lines: LineToSend[]): lines is PricedLine[] {
    return lines.every(({ price }) => price !== null);
}

export function linkLines(asked: CartLine[], variants: SaleVariant[]) {
    const lines = asked.flatMap(({ variantId, quantity }): DraftLine[] => {
        const variant = variants.find(({ id }) => id === variantId);
        if (!variant) return [];
        const available = variant.left ? Math.min(quantity, variant.left) : quantity;
        return [{ variant, quantity: available, asked: quantity, typedPrice: null, oldPrice: null }];
    });
    return lines.length === asked.length ? lines : null;
}

export function piecesOf(lines: DraftLine[], variantId: number) {
    const line = lines.find(({ variant }) => variant.id === variantId);
    return line && canSell(line) ? line.quantity : 0;
}

export function canAdd(lines: DraftLine[], { id, kind, left }: SaleVariant) {
    const pieces = piecesOf(lines, id);
    return kind === 'service' ? pieces === 0 : left !== null && left > pieces;
}

export function addVariant(lines: DraftLine[], variant: SaleVariant) {
    const isKnown = lines.some((line) => line.variant.id === variant.id);
    const added = canAdd(lines, variant) ? 1 : 0;
    if (!isKnown) {
        return added ? [...lines, { variant, quantity: 1, asked: 0, typedPrice: null, oldPrice: null }] : lines;
    }
    const quantity = piecesOf(lines, variant.id) + added;
    return refreshLines(changeQuantity(lines, variant.id, quantity), [variant]);
}

export function typePrice(lines: DraftLine[], variantId: number, typedPrice: number | null) {
    return lines.map((line) => (line.variant.id === variantId ? { ...line, typedPrice } : line));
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
