import { readdir, readFile } from 'node:fs/promises';

const folder = new URL('../packages/locales/', import.meta.url);

interface Locale {
    name: string;
    dir: string;
    text: Record<string, string>;
}

async function readLocale(file: string) {
    return JSON.parse(await readFile(new URL(file, folder), 'utf8')) as Locale;
}

function valueNames(text = '') {
    return [...new Set(text.match(/\{\w+\}/g))].sort((a, b) => a.localeCompare(b)).join(' ');
}

function findProblems(locale: Locale, english: Locale) {
    const keys = Object.keys(english.text);
    return [
        ...(locale.name ? [] : ['name is missing']),
        ...(['ltr', 'rtl'].includes(locale.dir) ? [] : ['dir must be ltr or rtl']),
        ...keys.filter((key) => !locale.text[key]?.trim()).map((key) => `missing: ${key}`),
        ...Object.keys(locale.text)
            .filter((key) => !keys.includes(key))
            .map((key) => `not in en.json: ${key}`),
        ...keys
            .filter((key) => locale.text[key] && valueNames(locale.text[key]) !== valueNames(english.text[key]))
            .map((key) => `values differ from en.json: ${key}`),
    ];
}

const english = await readLocale('en.json');
const files = (await readdir(folder)).filter((file) => file.endsWith('.json') && file !== 'package.json');

for (const file of files) {
    for (const problem of findProblems(await readLocale(file), english)) {
        console.error(`${file}: ${problem}`);
        process.exitCode = 1;
    }
}
