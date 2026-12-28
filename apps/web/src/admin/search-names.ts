export function simplify(text: string) {
    return text
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/[ىی]/g, 'ي')
        .replace(/ک/g, 'ك')
        .replace(/ة/g, 'ه');
}

function words(text: string) {
    return simplify(text)
        .split(/[^\p{L}]+/u)
        .map((word) => word.replace(/^ال/, ''))
        .filter((word) => word !== '');
}

export function matchesName(name: string, typed: string) {
    const nameWords = words(name);
    return words(typed).every((start) => nameWords.some((word) => word.startsWith(start)));
}

export function translatedNames(type: 'language' | 'currency', languages: string[]) {
    const names = languages.map((language) => new Intl.DisplayNames([language], { type }));
    return (code: string) => names.map((name) => name.of(code) ?? '').join(' ');
}
