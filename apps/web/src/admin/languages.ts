import { matchesName, simplify, translatedNames } from './search-names.ts';

export interface Language {
    code: string;
    name: string;
}

const names = import.meta.glob<string>(['../../../../packages/locales/*.json', '!**/package.json'], {
    import: 'name',
    query: '?name&lang.json',
    eager: true,
});

export const languages: Language[] = Object.entries(names).map(([path, name]) => ({
    code: path.replace(/^.*\/|\.json$/g, ''),
    name,
}));

const translatedName = translatedNames('language', ['ar', 'en']);

export function searchLanguages(all: Language[], typed: string) {
    const query = simplify(typed);
    return all.filter(({ code, name }) => simplify(name).includes(query) || matchesName(translatedName(code), typed));
}
