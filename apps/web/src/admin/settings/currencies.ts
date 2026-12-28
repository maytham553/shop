import type { Currency } from '@shop/contracts';
import { matchesName, translatedNames } from '../search-names.ts';

export function searchCurrencies(all: Currency[], typed: string, language: string) {
    const names = translatedNames('currency', [language, 'en']);
    return all.filter(({ code }) => matchesName(`${code} ${names(code)}`, typed));
}
