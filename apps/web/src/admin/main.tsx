import { browserLanguage, loadLocale } from '../shared/locale.ts';
import { start } from '../shared/start.tsx';
import { Admin } from './admin.tsx';
import { sections } from './sections.ts';

start(await loadLocale(browserLanguage()), <Admin sections={sections} basename="/admin" />);
