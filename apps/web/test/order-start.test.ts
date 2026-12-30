import { afterEach, expect, it, vi } from 'vitest';
import { loadNewOrder } from '../src/admin/orders/start.ts';

const code = 'k7x2m9q4t8wz';
const watch = { id: 57, name: 'Watch', label: '', price: 100, picture: '', deleted: false, left: 2 };
const confirmed = { id: 1042, by: 'Sara', at: '2026-12-28T11:20:00.000Z' };

function answer({ order = null as object | null, variants = [watch] as object[] } = {}) {
    const request = vi.fn((address: string) => {
        if (address.includes('/orders/code/')) return Promise.resolve(Response.json({ order }));
        if (address.includes('/variants')) return Promise.resolve(Response.json({ variants }));
        return Promise.resolve(Response.json({ shop: null, picturesUrl: '' }));
    });
    vi.stubGlobal('fetch', request);
    return request;
}

const open = (query: string) => loadNewOrder(`https://shop.example/admin/new${query}`);

afterEach(() => {
    vi.unstubAllGlobals();
});

it('starts an empty order without a link', async () => {
    answer();
    expect(await open('?fbclid=1')).toMatchObject({ link: 'none', lines: [] });
});

it('fills in the order of a link under its own code', async () => {
    answer();
    expect(await open(`?c=${code}&i=57x2`)).toMatchObject({ link: 'good', code, lines: [{ quantity: 2 }] });
});

it.each([
    ['fewer pieces', { left: 1 }],
    ['no pieces', { left: 0 }],
    ['a deleted product', { deleted: true }],
])('warns about %s', async (_name, change) => {
    answer({ variants: [{ ...watch, ...change }] });
    expect(await open(`?c=${code}&i=57x2`)).toMatchObject({ link: 'short', code });
});

it.each([
    ['another shape', `?c=${code}&i=57`],
    ['no products', `?c=${code}`],
    ['no code', '?i=57x2'],
    ['a product that the shop never had', `?c=${code}&i=57x2,99x1`],
])('starts an empty order with a new code for a link with %s', async (_name, query) => {
    answer();
    const start = await open(query);
    expect(start).toMatchObject({ link: 'broken', lines: [] });
    expect(start).not.toMatchObject({ code });
});

it('leads to the order of a used link without reading its products', async () => {
    const request = answer({ order: confirmed });
    expect(await open(`?c=${code}&i=99x1`)).toEqual({ link: 'used', order: confirmed });
    expect(request).toHaveBeenCalledOnce();
});

it('asks for the price of a service that a link holds', async () => {
    const service = { ...watch, kind: 'service', price: null, left: null };
    answer({ variants: [service] });
    expect(await open(`?c=${code}&i=57x2`)).toMatchObject({ link: 'good', lines: [{ quantity: 2, typedPrice: null }] });
});
