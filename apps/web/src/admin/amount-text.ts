export function parseAmount(typed: string, decimals: number) {
    const text = typed
        .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) % 16))
        .replaceAll('٫', '.')
        .replaceAll('٬', ',')
        .replace(/\s/g, '');
    const commasOnlyGroup = decimals === 0 || text.includes('.');
    const plain = (commasOnlyGroup ? text : text.replace(/,(\d{0,2})$/, '.$1')).replaceAll(',', '');

    const [whole = '', fraction = '', ...rest] = plain.split('.');
    const digits = whole + fraction;
    if (!/^\d*$/.test(digits) || fraction.length > decimals || rest.length > 0) return undefined;
    const amount = Number(whole + fraction.padEnd(decimals, '0'));
    if (!Number.isSafeInteger(amount)) return undefined;
    return digits === '' ? null : amount;
}

export function amountText(amount: number | null, decimals: number) {
    if (amount === null) return '';
    return (amount / 10 ** decimals).toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
}
