import { PicturesUrlContext } from '../shared/context.tsx';
import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { LoadError } from '../shared/page-message.tsx';
import { loadShop } from '../shared/shop.ts';
import { start } from '../shared/start.tsx';
import { Store } from './store.tsx';

const details = await loadShop().catch(() => null);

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
