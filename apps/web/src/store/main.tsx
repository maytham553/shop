import { api } from '../shared/api.ts';
import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { start } from '../shared/start.tsx';
import { Store } from './store.tsx';

const response = await api.api.public.shop.$get().catch(() => null);
const shop = response?.ok ? (await response.json()).shop : null;
const translate = await loadLocale(shop?.language ?? browserLanguage());

start(response?.ok ? <Store shop={shop} translate={translate} /> : <p>{translate('error.unexpected')}</p>);
