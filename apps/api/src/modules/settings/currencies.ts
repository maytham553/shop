import type { Currency } from '@shop/contracts';
import { AppError } from '../../errors.ts';

export const currencies: Currency[] = Intl.supportedValuesOf('currency').map((code) => ({
    code,
    decimals:
        new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits ?? 0,
}));

export function currencyDecimals(code: string) {
    const currency = currencies.find((known) => known.code === code);
    if (!currency) throw new AppError('invalid_input');
    return currency.decimals;
}
