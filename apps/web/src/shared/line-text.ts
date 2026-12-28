export interface TextLine {
    readonly name: string;
    readonly label: string;
    readonly price: number;
    readonly quantity: number;
}

export function piecesText({ name, label, quantity }: Omit<TextLine, 'price'>) {
    return `${String(quantity)} × ${[name, label].filter(Boolean).join(' · ')}`;
}

export function lineText(line: TextLine, money: (amount: number) => string) {
    return `${piecesText(line)}\n${money(line.price * line.quantity)}`;
}
