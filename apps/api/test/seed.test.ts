import { afterAll, beforeAll, expect, it } from 'vitest';
import { addSampleData } from '../seed/sample-data.ts';
import { startDatabase } from './database.ts';
import { memoryStorage } from './storage.ts';
import { createTestApp, ownerEmail, signInAs } from './test-app.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;

beforeAll(async () => {
    database = await startDatabase();
});
afterAll(() => database.stop());

it('can run twice', async () => {
    const storage = memoryStorage();
    await addSampleData(database.db, storage, ownerEmail);
    await addSampleData(database.db, storage, ownerEmail);

    const app = createTestApp(database);
    const response = await app.request('/api/public/shop');
    expect(await response.json()).toMatchObject({ shop: { currency: 'IQD' } });

    const sales = await signInAs(app, database.db, 'sales');
    const { products } = (await (await sales.request('/api/products')).json()) as { products: unknown[] };
    expect(products).toHaveLength(5);
    const main = await signInAs(app, database.db, 'main');
    const { categories } = (await (await main.request('/api/main/categories')).json()) as { categories: unknown[] };
    expect(categories).toHaveLength(4);
});
