import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { start } from '../shared/start.tsx';

const translate = await loadLocale(browserLanguage());

start(<h1 className="p-4 text-xl">{translate('admin.title')}</h1>);
