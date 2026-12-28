import type { ReactNode } from 'react';
import { LocaleProvider, PicturesUrlContext, ShopContext, type ShopDetails } from '../shared/context.tsx';
import type { Locale } from '../shared/locale.ts';

interface StoreContextsProps {
    readonly locale: Locale;
    readonly shop: ShopDetails | null;
    readonly picturesUrl: string;
    readonly children: ReactNode;
}

export function StoreContexts({ locale, shop, picturesUrl, children }: StoreContextsProps) {
    return (
        <LocaleProvider locale={locale}>
            <ShopContext value={shop}>
                <PicturesUrlContext value={picturesUrl}>{children}</PicturesUrlContext>
            </ShopContext>
        </LocaleProvider>
    );
}
