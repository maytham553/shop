import { api } from '../../shared/api.ts';

export async function loadCurrencies() {
    const response = await api.api.main.settings.currencies.$get();
    return (await response.json()).currencies;
}

async function loadSettings() {
    const response = await api.api.main.settings.$get();
    return (await response.json()).settings;
}

export type LoadedSettings = Awaited<ReturnType<typeof loadShopSettings>>;

export async function loadShopSettings() {
    const [settings, currencies] = await Promise.all([loadSettings(), loadCurrencies()]);
    return { settings, currencies };
}
