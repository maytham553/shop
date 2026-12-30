import { eq } from 'drizzle-orm';
import type { Database } from '../src/db/index.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { users } from '../src/modules/users/schema.ts';
import type { Storage } from '../src/pictures/storage.ts';
import { addExpenses } from './expenses.ts';
import { addLoss, addOrders } from './orders.ts';
import { addProducts } from './products.ts';

export async function addSampleData(db: Database, storage: Storage, ownerEmail: string) {
    await db.transaction(async (tx) => {
        await addShop(tx);
        await addUsers(tx, ownerEmail);
        const mainId = await findSampleUser(tx, 'sample-main');
        const salesId = await findSampleUser(tx, 'sample-sales');
        if (await addProducts(tx, storage, mainId)) {
            await addOrders(tx, mainId, salesId);
            await addLoss(tx, mainId);
            await addExpenses(tx, mainId);
        }
    });
}

async function addShop(db: Database) {
    await db
        .insert(shopSettings)
        .values({
            id: 1,
            name: 'محلي',
            language: 'ar',
            adminLanguage: 'ar',
            currency: 'IQD',
            currencyDecimals: 0,
            timeZone: 'Asia/Baghdad',
            whatsapp: '9647000000000',
            deliveryFee: 6000,
        })
        .onConflictDoNothing();
}

async function addUsers(db: Database, ownerEmail: string) {
    await db
        .insert(users)
        .values([
            { email: ownerEmail, role: 'main' },
            { email: 'main@example.com', name: 'سارة', role: 'main', googleId: 'sample-main' },
            { email: 'sales@example.com', name: 'علي', role: 'sales', googleId: 'sample-sales' },
            { email: 'new@example.com', role: 'sales' },
            {
                email: 'banned@example.com',
                name: 'حسن',
                role: 'sales',
                googleId: 'sample-banned',
                bannedAt: new Date(),
            },
        ])
        .onConflictDoNothing();
}

async function findSampleUser(db: Database, googleId: string) {
    const [user] = await db.select().from(users).where(eq(users.googleId, googleId));
    if (!user) throw new Error(`The sample user ${googleId} is missing`);
    return user.id;
}
