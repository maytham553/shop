import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { problemSchema } from '@shop/contracts';
import { endAllSessions, signIn } from '../src/modules/users/index.ts';
import { sessions, users } from '../src/modules/users/schema.ts';
import { startDatabase } from './database.ts';
import { createTestApp, ownerEmail, signInAs } from './test-app.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;
let app: ReturnType<typeof createTestApp>;
let sales: Awaited<ReturnType<typeof signInAs>>;

beforeAll(async () => {
    database = await startDatabase();
    app = createTestApp(database);
});
afterAll(() => database.stop());
beforeEach(async () => {
    await database.db.delete(sessions);
    await database.db.delete(users);
    sales = await signInAs(app, database.db, 'sales');
});

async function expectRefusal(code: string) {
    const response = await sales.request('/api/me');
    expect(response.status).toBe(401);
    expect(problemSchema.parse(await response.json()).code).toBe(code);
}

it('tells a user banned while working that the account is not found', async () => {
    await database.db.update(users).set({ bannedAt: new Date() }).where(eq(users.id, sales.id));
    await expectRefusal('account_not_found');
});

it('asks for sign-in again when the session expires, even after a ban', async () => {
    await database.db.update(users).set({ bannedAt: new Date() });
    await database.db.update(sessions).set({ expiresAt: new Date() });
    await expectRefusal('unauthenticated');
});

it('ends every session of one person', async () => {
    const otherDevice = await signInAs(app, database.db, 'sales');
    const main = await signInAs(app, database.db, 'main');
    await database.db.transaction((tx) => endAllSessions(tx, sales.id));

    await expectRefusal('unauthenticated');
    expect((await otherDevice.request('/api/me')).status).toBe(401);
    expect((await main.request('/api/me')).status).toBe(200);
});

it('uses a changed role at once', async () => {
    await database.db.update(users).set({ role: 'main' }).where(eq(users.id, sales.id));
    expect(await (await sales.request('/api/me')).json()).toMatchObject({ user: { role: 'main' } });
});

it('lets in one person who signs in for the first time on several devices at once', async () => {
    const account = { googleId: 'google-1', email: 'sales@example.com', name: 'Ali' };
    const devices = Array.from({ length: 5 }, () => signIn(database.db, account, ownerEmail));
    expect(await Promise.all(devices)).toHaveLength(5);
});

it('signs one person out of all their devices', async () => {
    const otherDevice = await signInAs(app, database.db, 'sales');
    const main = await signInAs(app, database.db, 'main');
    expect((await sales.request('/api/sign-out/all', { method: 'POST' })).status).toBe(204);

    await expectRefusal('unauthenticated');
    expect((await otherDevice.request('/api/me')).status).toBe(401);
    expect((await main.request('/api/me')).status).toBe(200);
});

it('saves the admin language of one person', async () => {
    const main = await signInAs(app, database.db, 'main');
    const choose = (language: string) =>
        sales.request('/api/me/language', {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ language }),
        });

    expect((await choose('ar')).status).toBe(204);
    expect((await choose('../ar')).status).toBe(400);
    expect(await (await sales.request('/api/me')).json()).toMatchObject({ user: { language: 'ar' } });
    expect(await (await main.request('/api/me')).json()).toMatchObject({ user: { language: null } });
});

it('tells the owner from another main user', async () => {
    const owner = await signInAs(app, database.db, 'owner');
    const main = await signInAs(app, database.db, 'main');
    expect(await (await owner.request('/api/me')).json()).toMatchObject({ user: { role: 'main', isOwner: true } });
    expect(await (await main.request('/api/me')).json()).toMatchObject({ user: { role: 'main', isOwner: false } });
});
