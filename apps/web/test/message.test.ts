import { expect, it } from 'vitest';
import { loadLocale } from '../src/shared/locale.ts';
import { whatsappAddress } from '../src/store/message.ts';

const dinar = { currency: 'IQD', currencyDecimals: 0, whatsapp: '9647700000000', deliveryFee: 6000 };
const watch = { name: 'Watch', label: 'Black · 41', price: 85_000, quantity: 1 };
const cable = { name: 'Cable & "co" #1', label: '', price: 5000, quantity: 2 };
const orderAddress = 'https://shop.example/admin/new?c=k7x2m9q4t8wz&i=57x1,61x2';

type Order = Parameters<typeof whatsappAddress>[0];

async function open(changes: Partial<Order> & { language?: string } = {}) {
    const { language = 'en', ...order } = changes;
    const locale = await loadLocale(language);
    const address = whatsappAddress({ shop: dinar, locale, lines: [watch, cable], orderAddress, ...order });
    const url = new URL(address);
    return { address, url, text: (url.searchParams.get('text') ?? '').replaceAll('\u00a0', ' ') };
}

it('opens the number of the shop with the whole order', async () => {
    const { url, text } = await open();
    expect(url.origin + url.pathname).toBe('https://wa.me/9647700000000');
    expect([...url.searchParams.keys()]).toEqual(['text']);
    expect(text).toBe(
        [
            'Hello, I would like to order:',
            '1 × Watch · Black · 41\nIQD 85,000',
            '2 × Cable & "co" #1\nIQD 10,000',
            'Delivery: IQD 6,000\nTotal: IQD 101,000',
            `Order link for the shop:\n${orderAddress}`,
        ].join('\n\n'),
    );
});

it('has no delivery line when delivery is free', async () => {
    const { text } = await open({ shop: { ...dinar, deliveryFee: 0 } });
    expect(text).not.toContain('Delivery');
    expect(text).toContain('Total: IQD 95,000');
});

it.each([
    ['USD', 2, '$850.00', '$1,010.00'],
    ['KWD', 3, 'KWD 85.000', 'KWD 101.000'],
])('writes %s with %i decimals', async (currency, currencyDecimals, price, total) => {
    const { text } = await open({ shop: { ...dinar, currency, currencyDecimals } });
    expect(text).toContain(`41\n${price}\n`);
    expect(text).toContain(`Total: ${total}\n`);
});

it.each(['ar', 'en'])('keeps the total and the link of the largest cart whole in %s', async (language) => {
    const name = 'ساعة '.repeat(24);
    const lines = Array.from({ length: 30 }, () => ({ name, label: name.slice(0, 80), price: 1000, quantity: 20 }));
    const { address, text } = await open({ language, lines });
    const { translate } = await loadLocale(language);
    const shown = text.split('20 × ').length - 1;
    expect(address.length).toBeLessThanOrEqual(8000);
    expect(shown).toBeGreaterThan(0);
    expect(text).toContain(`\n\n${translate('wa.others', { n: 30 - shown })}\n\n`);
    expect(text).toContain('606,000');
    expect(text.endsWith(`\n${orderAddress}`)).toBe(true);
    expect(text).not.toMatch(/[\u2066-\u2069]/);
});
