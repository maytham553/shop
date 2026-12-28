import type { Database } from '../src/db/index.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';

export async function addSampleData(db: Database) {
    await db.transaction(async (tx) => {
        await addShop(tx);
    });
}

async function addShop(db: Database) {
    await db
        .insert(shopSettings)
        .values({ id: 1, name: 'محلي', language: 'ar', currency: 'IQD', whatsapp: '9647000000000' })
        .onConflictDoNothing();
}
