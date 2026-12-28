import { problemSchema } from '@shop/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { connect } from '../src/db/index.ts';
import { requestLimits } from '../src/limits.ts';
import { webRoutes } from '../src/web.ts';
import { createTestApp } from './test-app.ts';

const db = connect('postgres://localhost/unused');
const signIn = '/api/public/auth/google';

type App = ReturnType<typeof createTestApp>;
let app: App;

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: 0 });
    app = createTestApp({ db, addressHeader: 'cf-connecting-ip' });
});

async function send(path: string, headers: Record<string, string>, times = 1) {
    let response = await app.request(path, { headers });
    for (let sent = 1; sent < times; sent += 1) response = await app.request(path, { headers });
    return response;
}

const from = (address: string) => ({ 'cf-connecting-ip': address });

describe('sign-in requests', () => {
    it('are refused after too many from one address, while another still signs in', async () => {
        expect((await send(signIn, from('203.0.113.1'), requestLimits.signIn)).status).toBe(302);

        const refused = await send(signIn, from('203.0.113.1'));
        expect(refused.status).toBe(429);
        expect(refused.headers.get('retry-after')).toBe('60');
        expect(refused.headers.get('cache-control')).toBe('no-store');
        expect(refused.headers.get('content-security-policy')).toContain("default-src 'self'");
        expect(problemSchema.parse(await refused.json()).code).toBe('too_many_requests');

        expect((await send(signIn, from('203.0.113.2'))).status).toBe(302);
        expect((await send('/missing', from('203.0.113.1'))).status).toBe(404);
    });

    it('work again in the next minute', async () => {
        await send(signIn, from('203.0.113.1'), requestLimits.signIn + 1);
        vi.setSystemTime(60_000);
        expect((await send(signIn, from('203.0.113.1'))).status).toBe(302);
    });

    it('do not get a new count from another header', async () => {
        await send(signIn, from('203.0.113.1'), requestLimits.signIn);
        const forged = { ...from('203.0.113.1'), 'x-forwarded-for': '198.51.100.7', 'x-real-ip': '198.51.100.7' };
        expect((await send(signIn, forged)).status).toBe(429);
    });

    it('count every IPv6 address of one home together', async () => {
        await send(signIn, from('2001:db8:1:2::1'), requestLimits.signIn);
        expect((await send(signIn, from('2001:db8:1:2:aaaa:bbbb:cccc:dddd'))).status).toBe(429);
        expect((await send(signIn, from('2001:db8:1:3::1'))).status).toBe(302);
    });

    it.each([
        ['the address is missing', 'cf-connecting-ip', { 'x-forwarded-for': '203.0.113.1' }],
        ['no header is named', '', from('203.0.113.1')],
    ])('are not limited when %s', async (_case, addressHeader, headers) => {
        app = createTestApp({ db, addressHeader });
        expect((await send(signIn, headers, requestLimits.signIn + 1)).status).toBe(302);
    });
});

describe('store pages', () => {
    const page = { ...from('203.0.113.1'), accept: 'text/html,*/*' };

    beforeEach(() => {
        app.route(
            '/',
            webRoutes({
                db,
                siteUrl: 'https://shop.example',
                folder: 'missing',
                callApi: (path) => app.request(path),
                loadStore: () =>
                    Promise.resolve({
                        renderStore: async (_request, { callApi }) => {
                            await callApi('/api/public/missing');
                            return new Response('store page');
                        },
                    }),
            }),
        );
    });

    it('count once each, without what they read inside, and then explain in two languages', async () => {
        expect(await (await send('/', page, requestLimits.other)).text()).toBe('store page');

        const refused = await send('/', page);
        expect(refused.status).toBe(429);
        expect(await refused.text()).toMatch(/dir="rtl">الطلبات[^]*dir="ltr">Too many/);
    });

    it('do not count files', async () => {
        await send('/', page, requestLimits.other);
        expect((await send('/assets/store-1a2b.js', page)).status).toBe(404);
    });

    it.each(['/assets/missing', '/assets/store-1a2b.js?n=1'])('count %s, which no page asks for', async (path) => {
        await send('/', page, requestLimits.other);
        expect((await send(path, page)).status).toBe(429);
    });
});
