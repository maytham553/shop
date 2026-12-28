import { api } from '../shared/api.ts';
import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { LoadError } from '../shared/page-message.tsx';
import { start } from '../shared/start.tsx';
import { Store } from './store.tsx';

const response = await api.api.public.shop.$get().catch(() => null);
const shop = response && (await response.json()).shop;

start(
    await loadLocale(shop?.language ?? browserLanguage()),
    response ? (
        <Store shop={shop} />
    ) : (
        <LoadError
            onRetry={() => {
                location.reload();
            }}
        />
    ),
);
