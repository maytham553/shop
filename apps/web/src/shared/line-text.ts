export interface TextLine {
    readonly name: string;
    readonly label: string;
    readonly price: number;
    readonly quantity: number;
}

export function lineText({ name, label, price, quantity }: TextLine, money: (amount: number) => string) {
    return `${String(quantity)} × ${[name, label].filter(Boolean).join(' · ')}\n${money(price * quantity)}`;
}
