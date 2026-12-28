import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { start } from '../shared/start.tsx';
import { DevApp } from './dev-app.tsx';

const locale = await loadLocale(browserLanguage());
start(locale, <DevApp firstLocale={locale} />);
