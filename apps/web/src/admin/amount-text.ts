export function parseAmount(typed: string, decimals: number) {
    const text = typed
        .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) % 16))
        .replaceAll('٫', '.')
        .replace(/[\s\p{Cf}]/gu, '');
    if (text === '') return null;

    const clear =
        decimals === 0
            ? /^(\d+|\d{1,3}([,٬]\d{3})+)$/
            : new RegExp(String.raw`^(?=.*\d)\d*(,\d{0,2}|\.\d{0,${String(decimals)}})?$`);
    if (!clear.test(text)) return undefined;

    const [whole = '', fraction = ''] = decimals === 0 ? [text.replace(/\D/g, '')] : text.split(/[.,]/);
    const amount = Number(whole + fraction.padEnd(decimals, '0'));
    return Number.isSafeInteger(amount) ? amount : undefined;
}

export function amountText(amount: number | null, decimals: number, useGrouping: boolean) {
    if (amount === null) return '';
    return (amount / 10 ** decimals).toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        useGrouping,
    });
}
