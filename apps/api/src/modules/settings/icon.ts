import { accentColors } from '@shop/contracts';
import type { Database } from '../../db/index.ts';
import type { Storage } from '../../pictures/storage.ts';
import { getShop } from './settings.ts';

function firstLetter(name: string) {
    const visible = name.replace(/^[\p{Cc}\p{Cf}\s]+/u, '');
    const [first] = new Intl.Segmenter().segment(visible);
    return (first?.segment ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;');
}

export async function drawIcon(db: Database, storage: Storage) {
    const shop = await getShop(db);
    if (shop?.logo) {
        const logo = await storage.read(`${shop.logo}/240.webp`);
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="12" fill="#fff" />
            <image width="64" height="64" href="data:image/webp;base64,${logo.toString('base64')}" />
        </svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <rect width="64" height="64" rx="12" fill="${accentColors[shop?.accent ?? 'blue']}" />
        <text x="32" y="30" fill="#fff" font-family="sans-serif" font-size="38" font-weight="600" text-anchor="middle" dominant-baseline="central">${firstLetter(shop?.name ?? '')}</text>
    </svg>`;
}
