export interface Language {
    code: string;
    name: string;
}

const names = import.meta.glob<string>('../../../../packages/locales/*.json', {
    import: 'name',
    query: '?name&lang.json',
    eager: true,
});

export const languages: Language[] = Object.entries(names)
    .filter(([path]) => !path.endsWith('/package.json'))
    .map(([path, name]) => ({ code: path.replace(/^.*\/|\.json$/g, ''), name }));

function simplify(text: string) {
    return text
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/[ىی]/g, 'ي')
        .replace(/ک/g, 'ك')
        .replace(/ة/g, 'ه');
}

function withoutArticle(word: string) {
    return word.replace(/^ال/, '');
}

function translatedWords(code: string) {
    return ['ar', 'en'].flatMap((language) =>
        simplify(new Intl.DisplayNames([language], { type: 'language' }).of(code) ?? '')
            .split(/[^\p{L}]+/u)
            .map(withoutArticle),
    );
}

export function searchLanguages(all: Language[], typed: string) {
    const query = simplify(typed);
    const start = withoutArticle(query);
    return all.filter(
        ({ code, name }) =>
            simplify(name).includes(query) ||
            (start !== '' && translatedWords(code).some((word) => word.startsWith(start))),
    );
}
