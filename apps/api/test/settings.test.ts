import { problemSchema, type ShopSettings, type ShopSetup } from '@shop/contracts';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { lockCurrency } from '../src/modules/settings/index.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { startDatabase } from './database.ts';
import { memoryStorage } from './storage.ts';
import { createTestApp, signInAs } from './test-app.ts';

type User = Awaited<ReturnType<typeof signInAs>>;

const setup: ShopSetup = {
    name: 'Example',
    language: 'ar',
    adminLanguage: 'en',
    currency: 'IQD',
    whatsapp: '9647700000000',
    logo: null,
    timeZone: 'Asia/Baghdad',
};

const settings: ShopSettings = {
    name: 'New name',
    about: 'Phones in Baghdad',
    language: 'en',
    adminLanguage: 'ar',
    currency: 'IQD',
    whatsapp: '9647800000000',
    logo: 'shop/0123456789ab',
    accent: 'green',
    deliveryFee: 96_000,
    cancelDays: 0,
    invoicePaper: 'receipt',
};

let database: Awaited<ReturnType<typeof startDatabase>>;
let app: ReturnType<typeof createTestApp>;
let owner: User;
let main: User;

beforeAll(async () => {
    database = await startDatabase();
    app = createTestApp(database);
    owner = await signInAs(app, database.db, 'owner');
    main = await signInAs(app, database.db, 'main');
});
afterAll(() => database.stop());
beforeEach(() => database.db.delete(shopSettings));

async function sendJson(user: User, method: string, path: string, body: unknown) {
    return user.request(path, {
        method,
        headers: { 'content-type': 'application/json' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
    });
}

const setUp = (body: unknown = setup, user = owner) => sendJson(user, 'POST', '/api/main/settings/setup', body);
const save = (body: unknown) => sendJson(main, 'PUT', '/api/main/settings', body);

async function readShop() {
    const response = await app.request('/api/public/shop');
    return ((await response.json()) as { shop: unknown }).shop;
}

async function readSettings() {
    const response = await main.request('/api/main/settings');
    return ((await response.json()) as { settings: unknown }).settings;
}

async function expectProblem(response: Response, status: number, code: string) {
    expect(response.status).toBe(status);
    expect(problemSchema.parse(await response.json()).code).toBe(code);
}

describe('first setup', () => {
    it('opens the shop to customers, who see only what the store needs', async () => {
        const closed = await app.request('/api/public/shop');
        expect(await closed.json()).toEqual({ shop: null, picturesUrl: 'https://pictures.example' });

        expect((await setUp()).status).toBe(204);
        expect(await readShop()).toEqual({
            ...setup,
            about: null,
            currencyDecimals: 0,
            deliveryFee: 0,
            accent: 'blue',
            invoicePaper: 'a4',
        });
        expect(await readSettings()).toMatchObject({ deliveryFee: 0, cancelDays: 3, currencyLocked: false });
    });

    it.each(['main', 'sales'] as const)('refuses the %s role', async (role) => {
        await expectProblem(await setUp(setup, await signInAs(app, database.db, role)), 404, 'not_found');
        expect(await readShop()).toBeNull();
    });

    it('happens once, even when two are sent together', async () => {
        const names = ['First', 'Second'];
        const responses = await Promise.all(names.map((name) => setUp({ ...setup, name })));
        expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual([204, 409]);

        const winner = names[responses.findIndex(({ ok }) => ok)];
        await expectProblem(await setUp({ ...setup, name: 'Third' }), 409, 'already_set_up');
        expect(await readShop()).toMatchObject({ name: winner });
    });

    it('has no settings before it', async () => {
        await expectProblem(await main.request('/api/main/settings'), 404, 'not_found');
        await expectProblem(await save(settings), 404, 'not_found');
    });

    it.each([
        ['broken JSON', '{"name":'],
        ['a wrong type', { ...setup, name: 5 }],
        ['a very long name', { ...setup, name: 'x'.repeat(81) }],
        ['an empty name', { ...setup, name: '  ' }],
        ['an unknown currency', { ...setup, currency: 'ZZZ' }],
        ['an unknown time zone', { ...setup, timeZone: 'Asia/Nowhere' }],
        ['a language that is not a code', { ...setup, language: '../en' }],
        ['a staff language that is not a code', { ...setup, adminLanguage: 'English' }],
        ['a missing staff language', { ...setup, adminLanguage: undefined }],
        ['a picture from another folder', { ...setup, logo: 'products/12/0123456789ab' }],
    ])('refuses %s', async (_, body) => {
        await expectProblem(await setUp(body), 400, 'invalid_input');
        expect(await readShop()).toBeNull();
    });
});

describe('WhatsApp number', () => {
    it.each(['+964 770 000 0000', '00964-770-000-0000', '٩٦٤٧٧٠٠٠٠٠٠٠٠', '\u200e+964 (770) 000.0000'])(
        'stores "%s" as digits',
        async (whatsapp) => {
            await setUp({ ...setup, whatsapp });
            expect(await readShop()).toMatchObject({ whatsapp: '9647700000000' });
        },
    );

    it.each(['0770 000 0000', '12345', '9647700000000000', 'call me', ''])('refuses "%s"', async (whatsapp) => {
        await expectProblem(await setUp({ ...setup, whatsapp }), 400, 'invalid_input');
    });
});

describe('settings', () => {
    beforeEach(() => setUp());

    it('saves every field', async () => {
        expect((await save(settings)).status).toBe(204);
        expect(await readSettings()).toMatchObject({ ...settings, timeZone: 'Asia/Baghdad' });
        expect(await readShop()).toMatchObject({ adminLanguage: 'ar', invoicePaper: 'receipt' });
    });

    it.each([
        [` ${'س'.repeat(60)} `, 'س'.repeat(60)],
        ['   ', null],
    ])('saves the sentence "%s" without the spaces around it', async (about, saved) => {
        expect((await save({ ...settings, about })).status).toBe(204);
        expect(await readShop()).toMatchObject({ about: saved });
    });

    it('cannot be changed by sales', async () => {
        const sales = await signInAs(app, database.db, 'sales');
        await expectProblem(await sendJson(sales, 'PUT', '/api/main/settings', settings), 404, 'not_found');
        expect(await readShop()).toMatchObject({ name: 'Example', adminLanguage: 'en' });
    });

    it.each([
        ['a negative fee', { deliveryFee: -1 }],
        ['a fee with a fraction', { deliveryFee: 1.5 }],
        ['a fee that is not a number', { deliveryFee: '5' }],
        ['a negative period', { cancelDays: -1 }],
        ['a color that is not offered', { accent: 'pink' }],
        ['a staff language that is not a code', { adminLanguage: '../en' }],
        ['a paper that is not offered', { invoicePaper: 'a5' }],
        ['a sentence of 61 characters', { about: 'x'.repeat(61) }],
    ])('refuses %s', async (_, change) => {
        await expectProblem(await save({ ...settings, ...change }), 400, 'invalid_input');
    });

    it('returns the path of an uploaded logo, ready to save', async () => {
        const storage = memoryStorage();
        const user = await signInAs(createTestApp({ ...database, storage }), database.db, 'main');
        const picture = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'red' } })
            .png()
            .toBuffer();
        const response = await user.request('/api/main/settings/logo', {
            method: 'POST',
            body: new Uint8Array(picture),
        });

        const { logo } = (await response.json()) as { logo: string };
        expect([...storage.files.keys()]).toContain(`${logo}/600.webp`);
        expect((await save({ ...settings, logo })).status).toBe(204);
        expect(await readShop()).toMatchObject({ logo });
    });
});

describe('icon', () => {
    async function readIcon() {
        const response = await app.request('/api/public/shop/icon.svg');
        expect(response.headers.get('content-type')).toBe('image/svg+xml');
        return response.text();
    }

    it('is a plain shape before the first setup', async () => {
        expect(await readIcon()).toMatch(/<rect [^>]*fill="#1746c7".*<text [^>]*><\/text>/s);
    });

    it.each([
        ['Example', 'E'],
        ['محلي', 'م'],
        ['<script>', '&lt;'],
        ['& Sons', '&amp;'],
        ['👨‍👩‍👧 Family', '👨‍👩‍👧'],
        ['e\u0301clair', 'e\u0301'],
        ['\u200fمحلي', 'م'],
    ])('shows the first letter of "%s" on the color of the shop', async (name, letter) => {
        await setUp();
        await save({ ...settings, name, logo: null });
        const icon = await readIcon();
        expect(icon).toContain('fill="#0b6b57"');
        expect(icon).toContain(`>${letter}</text>`);
    });

    it.each([
        ['wide', { width: 200, height: 50 }, { side: 'black', above: 'white' }],
        ['tall', { width: 50, height: 200 }, { side: 'white', above: 'black' }],
    ])('is a square PNG with the whole %s logo on white', async (_, size, { side, above }) => {
        const storage = memoryStorage();
        const user = await signInAs(createTestApp({ ...database, storage }), database.db, 'main');
        const logo = await sharp({ create: { ...size, channels: 4, background: 'black' } })
            .png()
            .toBuffer();
        const uploaded = await user.request('/api/main/settings/logo', {
            method: 'POST',
            body: new Uint8Array(logo),
        });
        await setUp({ ...setup, ...((await uploaded.json()) as { logo: string }) });

        const response = await user.request('/api/public/shop/icon.png');
        expect(response.headers.get('content-type')).toBe('image/png');
        expect(response.headers.get('cache-control')).toBe('public, max-age=86400');
        const icon = sharp(await response.arrayBuffer());
        expect(await icon.metadata()).toMatchObject({ format: 'png', width: 96, height: 96, hasAlpha: false });
        const pixels = await icon.raw().toBuffer();
        const colorAt = (x: number, y: number) => ((pixels[(y * 96 + x) * 3] ?? 0) > 200 ? 'white' : 'black');
        expect(colorAt(48, 48)).toBe('black');
        expect(colorAt(2, 48)).toBe(side);
        expect(colorAt(48, 2)).toBe(above);
    });

    it('fills what is transparent in the logo with white', async () => {
        const storage = memoryStorage();
        const clear = { create: { width: 240, height: 240, channels: 4, background: '#00000000' } } as const;
        await storage.upload('shop/0123456789ab/240.webp', await sharp(clear).webp().toBuffer());
        await setUp({ ...setup, logo: 'shop/0123456789ab' });
        const response = await createTestApp({ ...database, storage }).request('/api/public/shop/icon.png');
        const { channels } = await sharp(await response.arrayBuffer()).stats();
        expect(channels.map(({ min }) => min)).toEqual([255, 255, 255]);
    });

    it('is not kept when it fails or when the shop has no logo', async () => {
        vi.spyOn(console, 'error').mockReturnValue();
        const readPng = async () => {
            const { status, headers } = await app.request('/api/public/shop/icon.png');
            return [status, headers.get('cache-control')];
        };
        await setUp();
        expect(await readPng()).toEqual([404, 'no-store']);
        await save({ ...settings, logo: 'shop/0123456789ab' });
        expect(await readPng()).toEqual([500, 'no-store']);
    });
});

describe('currency', () => {
    beforeEach(() => setUp());

    it.each([
        ['USD', 2],
        ['KWD', 3],
    ])('changes to %s with %i decimals, together with the fee', async (currency, currencyDecimals) => {
        const { currencies } = (await (await main.request('/api/main/settings/currencies')).json()) as {
            currencies: unknown;
        };
        expect(currencies).toContainEqual({ code: currency, decimals: currencyDecimals });

        await save({ ...settings, currency, deliveryFee: 500 });
        expect(await readSettings()).toMatchObject({ currency, currencyDecimals, deliveryFee: 500 });
    });

    it('keeps the saved decimals while the currency stays the same', async () => {
        await database.db.update(shopSettings).set({ currencyDecimals: 3 });
        await save(settings);
        expect(await readSettings()).toMatchObject({ currency: 'IQD', currencyDecimals: 3 });
    });

    it('cannot change after it is locked, while the rest can', async () => {
        await lockCurrency(database.db, 'IQD');
        await expectProblem(await save({ ...settings, currency: 'USD' }), 409, 'currency_locked');
        expect(await readSettings()).toMatchObject({ name: 'Example', currency: 'IQD', currencyLocked: true });
        expect((await save(settings)).status).toBe(204);
    });

    it('refuses a change that was waiting for the first product', async () => {
        const change = await database.db.transaction(async (tx) => {
            await lockCurrency(tx, 'IQD');
            const waiting = save({ ...settings, currency: 'USD' });
            await new Promise((resolve) => setTimeout(resolve, 200));
            return { waiting };
        });
        await expectProblem(await change.waiting, 409, 'currency_locked');
    });

    it('refuses the first product when its price was typed in the old currency', async () => {
        await save({ ...settings, currency: 'USD' });
        await expect(lockCurrency(database.db, 'IQD')).rejects.toMatchObject({ code: 'currency_changed' });
        expect(await readSettings()).toMatchObject({ currencyLocked: false });
    });
});
