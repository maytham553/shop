import type { Shop } from '@shop/contracts';
import { createContext, use, useLayoutEffect, type ReactNode } from 'react';
import type { Locale } from './locale.ts';

const LocaleContext = createContext<Locale | null>(null);

interface LocaleProviderProps {
    readonly locale: Locale;
    readonly children: ReactNode;
}

export function LocaleProvider({ locale, children }: LocaleProviderProps) {
    useLayoutEffect(() => {
        document.documentElement.lang = locale.language;
        document.documentElement.dir = locale.dir;
    }, [locale]);
    return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale() {
    const locale = use(LocaleContext);
    if (!locale) throw new Error('LocaleProvider is missing');
    return locale;
}

export function useTranslate() {
    return useLocale().translate;
}

export type ShopDetails = Pick<Shop, 'name' | 'currency'> & {
    currencyDecimals: number;
    timeZone: string;
};

export const ShopContext = createContext<ShopDetails | null>(null);

export function useShop() {
    const shop = use(ShopContext);
    if (!shop) throw new Error('ShopContext is missing');
    return shop;
}

export const PicturesUrlContext = createContext<string | null>(null);

export function usePicturesUrl() {
    const url = use(PicturesUrlContext);
    if (url === null) throw new Error('PicturesUrlContext is missing');
    return url;
}
