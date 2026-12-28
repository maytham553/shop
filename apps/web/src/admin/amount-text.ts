export function cleanAmountText(typed: string, decimals: number) {
    const text = typed
        .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) % 16))
        .replace(/٫|(?:[,٬]$)/g, '.')
        .replace(/[٬\s]/g, '');
    const whole = decimals === 0 ? text.replace(/\.$/, '') : text;
    const allowed = decimals === 0 ? /^[\d,]*$/ : new RegExp(String.raw`^[\d,]*(\.\d{0,${String(decimals)}})?$`);
    return allowed.test(whole) && Number.isSafeInteger(parseAmount(whole, decimals) ?? 0) ? whole : null;
}

export function parseAmount(text: string, decimals: number) {
    const [whole = '', fraction = ''] = text.replaceAll(',', '').split('.');
    return whole || fraction ? Number(whole + fraction.padEnd(decimals, '0')) : null;
}

export function amountText(amount: number | null, decimals: number) {
    if (amount === null) return '';
    return (amount / 10 ** decimals).toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
}
