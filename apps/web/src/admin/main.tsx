import { api } from '../shared/api.ts';
import { PicturesUrlContext } from '../shared/context.tsx';
import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { LoadError } from '../shared/page-message.tsx';
import { start } from '../shared/start.tsx';
import { Admin } from './admin.tsx';
import { sections } from './sections.ts';

const response = await api.api.public.shop.$get().catch(() => null);

start(
    await loadLocale(browserLanguage()),
    response ? (
        <PicturesUrlContext value={(await response.json()).picturesUrl}>
            <Admin sections={sections} basename="/admin" />
        </PicturesUrlContext>
    ) : (
        <LoadError
            onRetry={() => {
                location.reload();
            }}
        />
    ),
);
