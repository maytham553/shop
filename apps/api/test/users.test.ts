import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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

describe('managing users', () => {
    let main: typeof sales;

    beforeEach(async () => {
        main = await signInAs(app, database.db, 'main');
    });

    const send = async (method: string, path: string, json?: unknown) =>
        main.request(`/api/main/users${path}`, {
            method,
            ...(json !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(json) }),
        });
    const post = (path: string, json?: unknown) => send('POST', path, json);
    const listUsers = async () => (await send('GET', '')).json();
    const codeOf = async (response: Response) => problemSchema.parse(await response.json()).code;

    it('stops a banned person at once, and lifting the ban does not bring old sessions back', async () => {
        expect((await post(`/${String(sales.id)}/ban`)).status).toBe(204);
        await expectRefusal('account_not_found');

        expect((await post(`/${String(sales.id)}/lift-ban`)).status).toBe(204);
        await expectRefusal('unauthenticated');
        const again = await signInAs(app, database.db, 'sales');
        expect((await again.request('/api/me')).status).toBe(200);
    });

    it('uses a changed role on the open session', async () => {
        const changeRole = (role: string) => send('PUT', `/${String(sales.id)}/role`, { role });

        expect((await changeRole('main')).status).toBe(204);
        expect((await sales.request('/api/main/users')).status).toBe(200);
        expect((await changeRole('sales')).status).toBe(204);
        expect((await sales.request('/api/main/users')).status).toBe(404);
        expect((await changeRole('owner')).status).toBe(400);
    });

    it('signs another person out of all their devices', async () => {
        const devices = [sales, await signInAs(app, database.db, 'sales'), main];
        expect((await post(`/${String(sales.id)}/sign-out`)).status).toBe(204);

        const answers = await Promise.all(devices.map(async (device) => device.request('/api/me')));
        expect(answers.map(({ status }) => status)).toEqual([401, 401, 200]);
    });

    it('does not let anyone touch the owner, not even the owner', async () => {
        const owner = await signInAs(app, database.db, 'owner');
        const path = `/api/main/users/${String(owner.id)}`;
        const before = await database.db.select().from(users).where(eq(users.id, owner.id));

        for (const person of [main, owner]) {
            for (const action of ['ban', 'lift-ban', 'sign-out']) {
                expect((await person.request(`${path}/${action}`, { method: 'POST' })).status, action).toBe(404);
            }
            const lowered = await person.request(`${path}/role`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ role: 'sales' }),
            });
            expect(lowered.status).toBe(404);
            expect((await person.request(path)).status).toBe(404);
        }
        expect(await database.db.select().from(users).where(eq(users.id, owner.id))).toEqual(before);
        expect((await owner.request('/api/me')).status).toBe(200);
    });

    it('lists the owner once, before the first sign-in and after being added by hand', async () => {
        const owner = { email: ownerEmail, name: null };
        const others = [{ email: 'sales@example.com' }, { email: 'main@example.com' }];
        expect(await listUsers()).toMatchObject({ owner, users: others });

        await database.db.insert(users).values({ email: ownerEmail, role: 'sales', bannedAt: new Date() });
        expect(await listUsers()).toMatchObject({ owner, users: others });
    });

    it('shows who signed in and who is banned, without the Google id', async () => {
        await signIn(database.db, { googleId: 'google-1', email: 'sales@example.com', name: 'Ali' }, ownerEmail);
        await post(`/${String(sales.id)}/ban`);
        const user = {
            id: sales.id,
            email: 'sales@example.com',
            name: 'Ali',
            role: 'sales',
            hasSignedIn: true,
            isBanned: true,
        };

        expect(await (await send('GET', `/${String(sales.id)}`)).json()).toEqual({ user });
        expect(await listUsers()).toEqual({
            owner: { email: ownerEmail, name: null },
            users: [
                user,
                {
                    id: main.id,
                    email: 'main@example.com',
                    name: null,
                    role: 'main',
                    hasSignedIn: false,
                    isBanned: false,
                },
            ],
        });
    });

    it('lets in a person who was added by email', async () => {
        const account = { googleId: 'google-2', email: 'new@example.com', name: 'Sara' };
        await expect(signIn(database.db, account, ownerEmail)).rejects.toThrow('account_not_found');

        expect((await post('', { email: ' New@Example.com ', role: 'sales' })).status).toBe(204);
        await signIn(database.db, account, ownerEmail);
        const [added] = await database.db.select().from(users).where(eq(users.email, 'new@example.com'));
        expect(added).toMatchObject({ name: 'Sara', role: 'sales' });
    });

    it('refuses an email that is already there', async () => {
        await post(`/${String(sales.id)}/ban`);
        for (const email of ['main@example.com', 'SALES@example.com', ownerEmail]) {
            const response = await post('', { email, role: 'main' });
            expect(response.status, email).toBe(409);
            expect(await codeOf(response)).toBe('user_exists');
        }
        await expectRefusal('account_not_found');
    });

    it('adds an email once when two people add it together', async () => {
        const added = await Promise.all([1, 2, 3].map(() => post('', { email: 'new@example.com', role: 'sales' })));
        expect(added.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([204, 409, 409]);
    });

    it.each(['', 'ali', 'ali@', 'a b@example.com'])('refuses "%s" as an email', async (email) => {
        expect((await post('', { email, role: 'sales' })).status).toBe(400);
    });

    it('answers a wrong user id without failing', async () => {
        expect((await send('GET', '/999999')).status).toBe(404);
        expect((await send('GET', '/99999999999')).status).toBe(400);
        expect((await send('GET', '/ali')).status).toBe(400);
    });
});
