import { afterAll, beforeAll, expect, it } from 'vitest';
import { addSampleData } from '../seed/sample-data.ts';
import { startDatabase } from './database.ts';
import { createTestApp, ownerEmail } from './test-app.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;

beforeAll(async () => {
    database = await startDatabase();
});
afterAll(() => database.stop());

it('can run twice', async () => {
    await addSampleData(database.db, ownerEmail);
    await addSampleData(database.db, ownerEmail);

    const response = await createTestApp(database).request('/api/public/shop');
    expect(await response.json()).toMatchObject({ shop: { currency: 'IQD' } });
});
