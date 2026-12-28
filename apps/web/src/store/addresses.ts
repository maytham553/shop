export function productAddress(id: number, variantId?: number) {
    const address = `/products/${String(id)}`;
    return variantId === undefined ? address : `${address}?v=${String(variantId)}`;
}

export function moreAddress(searched: string, next: number) {
    const query = new URLSearchParams({ ...(searched && { q: searched }), before: String(next) });
    return `/?${query.toString()}`;
}
