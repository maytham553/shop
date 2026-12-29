import { expect, it } from 'vitest';
import { invoiceText } from '../src/admin/orders/invoice-text.ts';
import type { Invoice } from '../src/admin/orders/load.ts';
import { loadLocale } from '../src/shared/locale.ts';

const shop: Invoice['shop'] = {
    name: 'Example',
    language: 'en',
    adminLanguage: 'ar',
    currency: 'IQD',
    currencyDecimals: 0,
    timeZone: 'Asia/Baghdad',
    whatsapp: '9647700000000',
    logo: null,
    accent: 'blue',
    deliveryFee: 7000,
    invoicePaper: 'a4',
    about: null,
};

const delivery: Invoice['order'] = {
    id: 1042,
    version: 3,
    kind: 'delivery',
    state: 'paid',
    steps: [],
    editable: false,
    phone: '07701112222',
    place: 'Karrada, street 62',
    lines: [
        { variantId: 57, name: 'Watch', label: 'Black · 41', price: 85_000, quantity: 1, picture: '' },
        { variantId: 61, name: 'Cable', label: '', price: 5000, quantity: 2, picture: '' },
    ],
    goods: 95_000,
    discount: 5000,
    deliveryFee: 6000,
    total: 96_000,
    cost: 71_234,
    profit: 18_766,
    history: [
        { id: 9, kind: 'paid', oldPrice: null, newPrice: null, by: 'Sara', at: '2026-12-29T09:00:00Z' },
        { id: 4, kind: 'created', oldPrice: null, newPrice: null, by: 'Ali', at: '2026-12-27T21:05:00Z' },
    ],
};

async function textOf(order: Partial<Invoice['order']> = {}, changes: Partial<Invoice['shop']> = {}) {
    const locale = await loadLocale(changes.language ?? 'en');
    const text = invoiceText({ order: { ...delivery, ...order }, shop: { ...shop, ...changes }, locale });
    return text.replaceAll('\u00a0', ' ');
}

it('sends what the customer bought and pays, and nothing else', async () => {
    expect(await textOf()).toBe(
        [
            'Example\nOrder 1042\n2026-12-28 00:05',
            '1 × Watch · Black · 41\nIQD 85,000',
            '2 × Cable\nIQD 10,000',
            'Goods: IQD 95,000\nDiscount: IQD 5,000\nDelivery: IQD 6,000\nTotal: IQD 96,000',
        ].join('\n\n'),
    );
});

it('has only the total in a direct sale without a discount', async () => {
    const text = await textOf({ kind: 'direct', phone: null, place: null, discount: 0, deliveryFee: 0, total: 95_000 });
    expect(text.split('\n\n').at(-1)).toBe('Total: IQD 95,000');
});

it('writes the saved number of decimals', async () => {
    const text = await textOf({}, { currency: 'KWD', currencyDecimals: 3 });
    expect(text).toContain('Total: KWD 96.000');
});

it('is written in the language of the customer pages', async () => {
    const { translate } = await loadLocale('ar');
    const text = await textOf({}, { language: 'ar' });
    expect(text).toContain(`${translate('total')}: `);
    expect(text).toContain('96,000');
});
