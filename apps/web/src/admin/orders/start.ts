import { newOrderCode, readCartLink } from '@shop/contracts';
import { api } from '../../shared/api.ts';
import { loadShop } from '../../shared/shop.ts';
import { linkLines, type DraftLine } from './draft.ts';
import { loadVariants } from './load.ts';

interface OrderStart {
    link: 'none' | 'good' | 'short' | 'broken';
    code: string;
    lines: DraftLine[];
}

async function readStart(query: URLSearchParams): Promise<OrderStart | { link: 'used'; order: ConfirmedOrder }> {
    const emptyOrder = { code: newOrderCode(), lines: [] };
    if (!query.has('c') && !query.has('i')) return { link: 'none', ...emptyOrder };
    const cart = readCartLink(query);
    if (!cart) return { link: 'broken', ...emptyOrder };
    const order = await findConfirmed(cart.code);
    if (order) return { link: 'used', order };
    const lines = linkLines(cart.lines, await loadVariants(cart.lines.map(({ variantId }) => variantId)));
    if (!lines) return { link: 'broken', ...emptyOrder };
    const isShort = lines.some(
        ({ variant, asked }) => variant.deleted || (variant.left !== null && asked > variant.left),
    );
    return { link: isShort ? 'short' : 'good', code: cart.code, lines };
}

export async function loadNewOrder(address: string) {
    const start = await readStart(new URL(address).searchParams);
    if (start.link === 'used') return start;
    const { shop } = await loadShop();
    return { ...start, deliveryFee: shop?.deliveryFee ?? 0 };
}

async function findConfirmed(code: string) {
    return (await (await api.api.orders.code[':code'].$get({ param: { code } })).json()).order;
}

export type ConfirmedOrder = NonNullable<Awaited<ReturnType<typeof findConfirmed>>>;
export type NewOrderStart = Exclude<Awaited<ReturnType<typeof loadNewOrder>>, { link: 'used' }>;
