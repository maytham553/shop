import { api } from '../shared/api.ts';
import { PicturesUrlContext } from '../shared/context.tsx';
import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { LoadError } from '../shared/page-message.tsx';
import { start } from '../shared/start.tsx';
import { Admin } from './admin.tsx';
import { sections } from './sections.ts';
import { SignIn } from './sign-in.tsx';
import { UserContext } from './user.ts';

async function firstScreen() {
    const { shop, picturesUrl } = await (await api.api.public.shop.$get()).json();
    if (location.pathname === '/admin/sign-in') return <SignIn shopName={shop?.name} />;

    const { user } = await (await api.api.me.$get()).json();
    return (
        <UserContext value={user}>
            <PicturesUrlContext value={picturesUrl}>
                <Admin sections={sections} basename="/admin" />
            </PicturesUrlContext>
        </UserContext>
    );
}

start(
    await loadLocale(browserLanguage()),
    await firstScreen().catch(() => (
        <LoadError
            onRetry={() => {
                location.reload();
            }}
        />
    )),
);
