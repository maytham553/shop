import { accentColors } from '@shop/contracts';
import { api } from './api.ts';

export async function loadShop() {
    const details = await (await api.api.public.shop.$get()).json();
    if (details.shop) {
        document.documentElement.style.setProperty('--color-accent', accentColors[details.shop.accent]);
    }
    return details;
}
