import type { Shop } from '@shop/contracts';
import type { Database } from '../../db/index.ts';
import { shopSettings } from './schema.ts';

export async function getShop(db: Database): Promise<Shop | null> {
    const [shop] = await db
        .select({
            name: shopSettings.name,
            language: shopSettings.language,
            currency: shopSettings.currency,
            whatsapp: shopSettings.whatsapp,
        })
        .from(shopSettings)
        .limit(1);
    return shop ?? null;
}
