export function goodsPrice(lines: { price: number; quantity: number }[]) {
    return lines.reduce((total, { price, quantity }) => total + price * quantity, 0);
}
