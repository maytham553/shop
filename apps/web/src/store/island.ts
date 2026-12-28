import { loadLocale } from '../shared/locale.ts';

export async function openIsland(id: string) {
    const element = document.getElementById(id);
    if (!element?.dataset.island) throw new Error(`#${id} is missing`);
    const data: unknown = JSON.parse(element.dataset.island);
    return { element, data, locale: await loadLocale(document.documentElement.lang) };
}
