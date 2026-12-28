import { expect, it } from 'vitest';
import { languages, searchLanguages } from '../src/admin/languages.ts';

const all = [
    { code: 'ar', name: 'العربية' },
    { code: 'en', name: 'English' },
    { code: 'pt', name: 'Português' },
    { code: 'pl', name: 'Polski' },
    { code: 'fr', name: 'Français' },
];

it('takes the languages from the language files', () => {
    expect(languages).toContainEqual({ code: 'ar', name: 'العربية' });
    expect(languages).toContainEqual({ code: 'en', name: 'English' });
    expect(languages.map(({ code }) => code)).not.toContain('package');
});

it.each([
    ['', ['ar', 'en', 'pt', 'pl', 'fr']],
    ['po', ['pt', 'pl']],
    ['francais', ['fr']],
    ['arabic', ['ar']],
    ['الفرنسيه', ['fr']],
    ['عرب', ['ar']],
    ['لغة عربية', []],
    ['xyz', []],
])('finds "%s"', (typed, codes) => {
    expect(searchLanguages(all, typed).map(({ code }) => code)).toEqual(codes);
});
