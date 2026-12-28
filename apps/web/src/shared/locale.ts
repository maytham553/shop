import type english from '@shop/locales/en.json';

type Locale = Omit<typeof english, 'text'> & { text: Partial<Record<TextKey, string>> };

type TextKey = keyof typeof english.text;
export type Translate = (key: TextKey, values?: Record<string, string | number>) => string;

const files = import.meta.glob<Locale>('../../../../packages/locales/*.json', { import: 'default' });

function findFile(code: string) {
    return files[`../../../../packages/locales/${code}.json`];
}

export function browserLanguage() {
    return navigator.language.split('-')[0] ?? 'en';
}

export function createTranslate(text: Locale['text'], fallback: Locale['text']): Translate {
    return (key, values = {}) =>
        (text[key] ?? fallback[key] ?? key).replace(/\{(\w+)\}/g, (placeholder, name: string) =>
            String(values[name] ?? placeholder),
        );
}

export async function loadLocale(code: string) {
    const loadEnglish = findFile('en');
    if (!loadEnglish) throw new Error('en.json is missing');
    const fallback = await loadEnglish();
    const load = findFile(code);
    const locale = load ? await load() : fallback;

    document.documentElement.lang = load ? code : 'en';
    document.documentElement.dir = locale.dir;
    return createTranslate(locale.text, fallback.text);
}
