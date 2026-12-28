import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { App } from '../src/app.ts';
import { startDatabase } from './database.ts';
import { createTestApp, expectProblem, openShop, signInAs } from './test-app.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;
let app: App;

beforeAll(async () => {
    database = await startDatabase();
    await openShop(database.db);
    app = createTestApp(database);
    await database.db.execute(sql`
        create or replace function simple_text(words text) returns text language plpgsql immutable strict as $$
        begin
            if words = 'slow' then perform pg_advisory_xact_lock_shared(1); end if;
            return words;
        end $$
    `);
});
afterAll(() => database.stop());

const search = (typed: string) => app.request(`/api/public/products/search?q=${typed}`);

it('keeps the shop open to everybody else while many customers search', { timeout: 10_000 }, async () => {
    const sales = await signInAs(app, database.db, 'sales');
    const finished = vi.fn();
    const searches = await database.db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(1)`);
        const waiting = Array.from({ length: 102 }, async () => {
            const { status } = await search('slow');
            finished();
            return status;
        });
        expect((await app.request('/api/public/products')).status).toBe(200);
        expect((await sales.request('/api/products/search?q=other')).status).toBe(200);
        await expectProblem(search('other'), 500, 'unexpected');
        expect(finished).not.toHaveBeenCalled();
        return waiting;
    });
    expect(new Set(await Promise.all(searches))).toEqual(new Set([200]));
    expect((await search('other')).status).toBe(200);
});
