import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { LoadError } from '../shared/page-message.tsx';
import { loadShop } from '../shared/shop.ts';
import { start } from '../shared/start.tsx';
import { adminLanguage } from './languages.ts';
import { loadSession, Session } from './session.tsx';
import { SignIn } from './sign-in.tsx';

async function open() {
    if (location.pathname === '/admin/sign-in') {
        const { shop } = await loadShop();
        return { locale: await loadLocale(adminLanguage(shop)), screen: <SignIn shopName={shop?.name} /> };
    }
    const session = await loadSession();
    return { locale: session.locale, screen: <Session first={session} /> };
}

const { locale, screen } = await open().catch(async () => ({
    locale: await loadLocale(browserLanguage()),
    screen: (
        <LoadError
            onRetry={() => {
                location.reload();
            }}
        />
    ),
}));
start(locale, screen);
