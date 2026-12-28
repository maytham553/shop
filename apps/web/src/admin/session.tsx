import { useState } from 'react';
import { api } from '../shared/api.ts';
import { LocaleProvider, PicturesUrlContext, ShopContext } from '../shared/context.tsx';
import { loadLocale } from '../shared/locale.ts';
import { ShopIcon } from '../shared/shop-icon.tsx';
import { loadShop } from '../shared/shop.ts';
import { Admin } from './admin.tsx';
import { adminLanguage } from './languages.ts';
import { ReloadContext } from './reload.ts';
import { sectionsFor } from './sections.ts';
import { loadCurrencies } from './settings/load.ts';
import { SetupPage, WaitForOwner } from './settings/setup-page.tsx';
import { UserContext } from './user.ts';

export async function loadSession() {
    const { shop, picturesUrl } = await loadShop();
    const { user } = await (await api.api.me.$get()).json();
    const locale = await loadLocale(adminLanguage(shop, user));
    const currencies = !shop && user.isOwner ? await loadCurrencies() : null;
    return { shop, picturesUrl, user, locale, currencies };
}

interface SessionProps {
    readonly first: Awaited<ReturnType<typeof loadSession>>;
}

export function Session({ first }: SessionProps) {
    const [{ shop, picturesUrl, user, locale, currencies }, setSession] = useState(first);
    const reload = async () => {
        setSession(await loadSession());
    };
    const setup = currencies ? <SetupPage currencies={currencies} /> : <WaitForOwner />;
    return (
        <LocaleProvider locale={locale}>
            <ShopIcon shop={shop} />
            <UserContext value={user}>
                <PicturesUrlContext value={picturesUrl}>
                    <ReloadContext value={reload}>
                        <ShopContext value={shop}>
                            {shop ? <Admin sections={sectionsFor(user.role)} basename="/admin" /> : setup}
                        </ShopContext>
                    </ReloadContext>
                </PicturesUrlContext>
            </UserContext>
        </LocaleProvider>
    );
}
