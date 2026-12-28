import type english from '@shop/locales/en.json';

type TextKey = keyof typeof english.text;
type Texts = Partial<Record<TextKey, string>>;
type LocaleFile = Omit<typeof english, 'text'> & { text: Texts };

export type { TextKey };
export type Translate = (key: TextKey, values?: Record<string, string | number>) => string;

export interface Locale {
    language: string;
    dir: string;
    translate: Translate;
}

const files = import.meta.glob<LocaleFile>(['../../../../packages/locales/*.json', '!**/package.json'], {
    import: 'default',
});

function findFile(language: string) {
    return files[`../../../../packages/locales/${language}.json`];
}

export function browserLanguage() {
    return navigator.language.split('-')[0] ?? 'en';
}

function keepDirection(value: string | number) {
    return typeof value === 'string' ? `\u2068${value}\u2069` : String(value);
}

export function createTranslate(text: Texts, fallback: Texts): Translate {
    return (key, values = {}) =>
        (text[key] ?? fallback[key] ?? key).replace(/\{(\w+)\}/g, (placeholder, name: string) =>
            keepDirection(values[name] ?? placeholder),
        );
}

export async function loadLocale(language: string): Promise<Locale> {
    const loadEnglish = findFile('en');
    if (!loadEnglish) throw new Error('en.json is missing');
    const fallback = await loadEnglish();
    const load = findFile(language);
    const file = load ? await load() : fallback;
    return {
        language: load ? language : 'en',
        dir: file.dir,
        translate: createTranslate(file.text, fallback.text),
    };
}
