import { inspect } from 'node:util';
import { cartLimits, writeCartLink } from '@shop/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessions, users } from '../src/modules/users/schema.ts';
import { startDatabase } from './database.ts';
import { fakeGoogle, strangerKey } from './google.ts';
import { createTestApp, ownerEmail, signInAs, siteUrl } from './test-app.ts';

let database: Awaited<ReturnType<typeof startDatabase>>;
let google: ReturnType<typeof fakeGoogle>;
let app: ReturnType<typeof createTestApp>;

beforeAll(async () => {
    database = await startDatabase();
});
afterAll(() => database.stop());
beforeEach(async () => {
    await database.db.delete(sessions);
    await database.db.delete(users);
    google = fakeGoogle(siteUrl);
    app = createTestApp({ db: database.db, google: google.client });
});

async function addUser(values: Partial<typeof users.$inferInsert> = {}) {
    await database.db.insert(users).values({ email: 'sales@example.com', role: 'sales', ...values });
}

function readCookies(response: Response) {
    return response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';')[0])
        .join('; ');
}

async function startSignIn(to?: string) {
    const query = to === undefined ? '' : `?${new URLSearchParams({ to }).toString()}`;
    const response = await app.request(`/api/public/auth/google${query}`);
    const address = new URL(response.headers.get('location') ?? '');
    return { address, cookie: readCookies(response), state: address.searchParams.get('state') ?? '' };
}

function finishSignIn(query: Record<string, string>, cookie: string) {
    return app.request(`/api/public/auth/google/callback?${new URLSearchParams(query).toString()}`, {
        headers: { cookie },
    });
}

async function signInWithGoogle(claims: object = {}, to?: string, key = undefined as typeof strangerKey | undefined) {
    const { cookie, state } = await startSignIn(to);
    const response = await finishSignIn({ code: google.codeFor(claims, key), state }, cookie);
    return { response, location: response.headers.get('location'), cookie: readCookies(response) };
}

async function readMe(cookie: string) {
    const response = await app.request('/api/me', { headers: { cookie } });
    return await response.json();
}

const refused = '/admin/sign-in?to=%2Fadmin%2F&error=account_not_found';
const failed = '/admin/sign-in?to=%2Fadmin%2F&error=unexpected';

async function expectNoSession({ response }: Awaited<ReturnType<typeof signInWithGoogle>>) {
    expect(response.headers.getSetCookie().join()).not.toContain('session=');
    expect(await database.db.select().from(sessions)).toEqual([]);
}

describe('sign-in with Google', () => {
    it('sends the browser to Google with our return address', async () => {
        const { address } = await startSignIn();
        expect(address.origin).toBe('https://accounts.google.com');
        expect(address.searchParams.get('redirect_uri')).toBe(`${siteUrl}/api/public/auth/google/callback`);
    });

    it('lets in an email that was added, whatever its letter case', async () => {
        await addUser();
        const { location, cookie, response } = await signInWithGoogle({ email: 'Sales@Example.com' });

        expect(location).toBe('/admin/');
        expect(response.headers.getSetCookie()).toContain('sign_in_request=; Max-Age=0; Path=/');
        expect(response.headers.getSetCookie().find((value) => value.startsWith('session='))).toMatch(
            /; Path=\/; Expires=.*; HttpOnly; Secure; SameSite=Lax$/,
        );
        expect(await readMe(cookie)).toEqual({
            user: {
                id: expect.any(Number) as number,
                email: 'sales@example.com',
                name: 'Ali',
                role: 'sales',
                isOwner: false,
                language: null,
            },
        });
    });

    it('stores only the hash of the token, for one month', async () => {
        await addUser();
        const { cookie } = await signInWithGoogle();
        const token = /session=([\w-]+)/.exec(cookie)?.[1] ?? '';
        const [session] = await database.db.select().from(sessions);

        expect(token).toHaveLength(43);
        expect(JSON.stringify(session)).not.toContain(token);
        const days = ((session?.expiresAt.getTime() ?? 0) - Date.now()) / (24 * 60 * 60 * 1000);
        expect(days).toBeCloseTo(30, 2);
    });

    it('knows the person by the Google id after the first sign-in', async () => {
        await addUser();
        await signInWithGoogle();

        expect((await signInWithGoogle({ email: 'new@example.com' })).location).toBe('/admin/');
        expect((await signInWithGoogle({ sub: 'google-2' })).location).toBe(refused);
    });

    it.each([
        ['an email that was not added', {}, { email: 'other@example.com' }],
        ['a banned user', { bannedAt: new Date() }, {}],
        ['a banned user who signed in before', { bannedAt: new Date(), googleId: 'google-1' }, {}],
        ['an email that Google did not verify', {}, { email_verified: false }],
    ])('refuses %s with the same answer', async (_kind, user, claims) => {
        await addUser(user);
        const result = await signInWithGoogle(claims);
        expect(result.location).toBe(refused);
        await expectNoSession(result);
    });

    it.each([
        ['made for another site', { aud: 'other-client' }, undefined],
        ['from another issuer', { iss: 'https://evil.example' }, undefined],
        ['that expired', { iat: 1, exp: 2 }, undefined],
        ['signed by a stranger', {}, strangerKey],
    ])('refuses a token %s', async (_kind, claims, key) => {
        vi.spyOn(console, 'error').mockReturnValue();
        await addUser();
        const result = await signInWithGoogle(claims, undefined, key);
        expect(result.location).toBe(failed);
        await expectNoSession(result);
    });

    it('logs why Google refused, without the code, the token or the email', async () => {
        const log = vi.spyOn(console, 'error').mockReturnValue();
        const inOneHour = Math.floor(Date.now() / 1000) + 3600;
        await signInWithGoogle({}, undefined, strangerKey);
        await signInWithGoogle({ iat: inOneHour, exp: inOneHour + 3600 });
        const { cookie, state } = await startSignIn();
        await finishSignIn({ code: 'used-code', state }, cookie);

        const logged = inspect(log.mock.calls, { depth: null });
        expect(log).toHaveBeenCalledTimes(3);
        expect(logged).toContain('invalid_grant');
        expect(logged).not.toMatch(/eyJ|sales@example\.com|google-1|used-code|code-\d/);
    });

    it('refuses an answer that this browser did not ask for', async () => {
        await addUser();
        const { cookie, state } = await startSignIn();
        const code = google.codeFor({});

        expect((await finishSignIn({ code, state }, '')).headers.get('location')).toBe(failed);
        expect((await finishSignIn({ code, state: 'other' }, cookie)).headers.get('location')).toBe(failed);
        expect((await finishSignIn({ code }, cookie)).headers.get('location')).toBe(failed);
        expect(google.answer).not.toHaveBeenCalled();
        expect(await database.db.select().from(sessions)).toEqual([]);
    });

    it('returns to the whole order link', async () => {
        await addUser();
        const link = '/admin/new?c=k7x2m9q4t8wz&i=57x2,61x1';
        expect((await signInWithGoogle({}, link)).location).toBe(link);
    });

    it('returns to the longest order link, and an address full of commas still fits in a cookie', async () => {
        await addUser();
        const lines = Array.from({ length: cartLimits.variants }, (_, index) => ({
            variantId: 9_999_999 - index,
            quantity: cartLimits.pieces,
        }));
        const link = `/admin/new?${writeCartLink({ code: 'k7x2m9q4t8wz', lines })}`;
        expect((await signInWithGoogle({}, link)).location).toBe(link);

        const { cookie } = await startSignIn(`/admin/new?i=${','.repeat(685)}`);
        expect(cookie).toContain('%252C');
        expect(cookie.length).toBeLessThan(4096);
    });

    it('opens the admin instead of an address that is too long', async () => {
        await addUser();
        expect((await signInWithGoogle({}, `/admin/new?i=${'1'.repeat(2000)}`)).location).toBe('/admin/');
    });

    it('returns without a message when the person cancels', async () => {
        const { cookie, state } = await startSignIn('/admin/new?c=x');
        const response = await finishSignIn({ error: 'access_denied', state }, cookie);
        expect(response.headers.get('location')).toBe('/admin/sign-in?to=%2Fadmin%2Fnew%3Fc%3Dx');
    });

    it('gives up on a silent Google, and the person can try again', async () => {
        vi.spyOn(console, 'error').mockReturnValue();
        const timeout = AbortSignal.timeout.bind(AbortSignal);
        const limit = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => timeout(1));
        google.goSilent(true);
        await addUser();

        const result = await signInWithGoogle({}, '/admin/new?c=x');
        expect(limit).toHaveBeenCalledWith(5000);
        expect(result.location).toBe('/admin/sign-in?to=%2Fadmin%2Fnew%3Fc%3Dx&error=unexpected');
        await expectNoSession(result);

        limit.mockRestore();
        google.goSilent(false);
        expect((await signInWithGoogle({}, '/admin/new?c=x')).location).toBe('/admin/new?c=x');
    });
});

describe('return address', () => {
    it.each(['/admin/new?c=k7x2m9q4t8wz&i=57x2,61x1', '/admin/orders/1042'])('returns to %s', async (address) => {
        await addUser();
        expect((await signInWithGoogle({}, address)).location).toBe(address);
    });

    it.each([
        'https://evil.example/admin/orders',
        '//evil.example/admin/',
        String.raw`/\evil.example/admin/`,
        String.raw`\\evil.example/admin/`,
        '/%2Fevil.example/admin/',
        '/%5Cevil.example/admin/',
        '%2F%2Fevil.example/admin/',
        '/\t/evil.example/admin/',
        '/admin/..//evil.example',
        '/admin/%2e%2e//evil.example',
        '/admin@evil.example',
        'javascript:alert(1)',
        'http://',
        '/products/12',
        '',
    ])('ignores %j', async (address) => {
        await addUser();
        expect((await signInWithGoogle({}, address)).location).toBe('/admin/');
    });
});

describe('owner', () => {
    it('enters without being added, with the main role', async () => {
        const { cookie } = await signInWithGoogle({ email: ownerEmail });
        expect(await readMe(cookie)).toMatchObject({ user: { email: ownerEmail, role: 'main' } });
    });

    it('stays the owner after a ban and a lower role in the database', async () => {
        await addUser({ email: ownerEmail, role: 'sales', bannedAt: new Date() });
        const { cookie } = await signInWithGoogle({ email: ownerEmail });
        expect(await readMe(cookie)).toMatchObject({ user: { role: 'main' } });
    });
});

describe('sign-out', () => {
    it('ends the session of this device only', async () => {
        const here = await signInAs(app, database.db, 'sales');
        const there = await signInAs(app, database.db, 'sales');

        const response = await here.request('/api/sign-out', { method: 'POST' });
        expect(response.status).toBe(204);
        expect(response.headers.get('set-cookie')).toMatch(/^session=; Max-Age=0/);
        expect((await here.request('/api/me')).status).toBe(401);
        expect((await there.request('/api/me')).status).toBe(200);
    });
});

describe('requests from another site', () => {
    const elsewhere = { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' };

    it.each([
        ['a form', { 'content-type': 'application/x-www-form-urlencoded' }],
        ['a raw body without a type', {}],
    ])('refuses %s', async (_kind, headers) => {
        const main = await signInAs(app, database.db, 'main');
        const body = new Uint8Array([1]);
        const init = { method: 'POST', body, headers: { ...elsewhere, ...headers } };

        expect((await main.request('/api/main/products/pictures', init)).status).toBe(400);
        expect((await main.request('/api/sign-out', init)).status).toBe(400);
        expect((await main.request('/api/me')).status).toBe(200);
    });

    it('gives a browser no permission to send any other type', async () => {
        const response = await app.request('/api/main/products/pictures', {
            method: 'OPTIONS',
            headers: { ...elsewhere, 'access-control-request-method': 'POST' },
        });
        expect(response.ok).toBe(false);
        expect(response.headers.get('access-control-allow-origin')).toBeNull();
    });
});

it('deletes expired sessions at the next sign-in', async () => {
    const sales = await signInAs(app, database.db, 'sales');
    await database.db.update(sessions).set({ expiresAt: new Date(0) });
    await signInAs(app, database.db, 'main');

    expect(await database.db.select().from(sessions).where(eq(sessions.userId, sales.id))).toEqual([]);
});
