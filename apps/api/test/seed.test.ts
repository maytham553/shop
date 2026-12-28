import { afterAll, beforeAll, expect, it } from 'vitest';
import { addSampleData } from '../seed/sample-data.ts';
import { createApp } from '../src/app.ts';
import { startDatabase } from './database.ts';
import { memoryStorage } from './storage.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;

beforeAll(async () => {
    database = await startDatabase();
});
afterAll(() => database.stop());

it('can run twice', async () => {
    await addSampleData(database.db);
    await addSampleData(database.db);

    const response = await createApp({ ...database, storage: memoryStorage() }).request('/api/public/shop');
    expect(await response.json()).toMatchObject({ shop: { currency: 'IQD' } });
});
