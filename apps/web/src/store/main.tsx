import { api } from '../shared/api.ts';
import { PicturesUrlContext } from '../shared/context.tsx';
import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { LoadError } from '../shared/page-message.tsx';
import { start } from '../shared/start.tsx';
import { Store } from './store.tsx';

const response = await api.api.public.shop.$get().catch(() => null);
const details = response && (await response.json());

start(
    await loadLocale(details?.shop?.language ?? browserLanguage()),
    details ? (
        <PicturesUrlContext value={details.picturesUrl}>
            <Store shop={details.shop} />
        </PicturesUrlContext>
    ) : (
        <LoadError
            onRetry={() => {
                location.reload();
            }}
        />
    ),
);
