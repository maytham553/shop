import { plainCode } from './plain-code.ts';

interface Label {
    productId: number;
    variantId: number;
}

// A reader types through the computer's keyboard: in Arabic "?v=" becomes "؟ر=" on Windows and "؟د=" on a Mac.
const labelEnd = /(\d{1,9})[?؟]\p{L}=(\d{1,9})$/u;

export function writeLabelLink(site: string, { productId, variantId }: Label) {
    return `${site}/products/${String(productId)}?v=${String(variantId)}`;
}

export function readLabelLink(text: string): Label | null {
    const [, productId, variantId] = labelEnd.exec(plainCode(text)) ?? [];
    return productId && variantId ? { productId: Number(productId), variantId: Number(variantId) } : null;
}
