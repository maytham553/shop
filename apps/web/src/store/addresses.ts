export function productAddress(id: number, variantId?: number) {
    const address = `/products/${String(id)}`;
    return variantId === undefined ? address : `${address}?v=${String(variantId)}`;
}
