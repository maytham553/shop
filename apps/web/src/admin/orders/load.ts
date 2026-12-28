import { orderStates, type OrderState } from '@shop/contracts';
import { api } from '../../shared/api.ts';
import { loadShop } from '../../shared/shop.ts';

export async function loadOrders(state: OrderState, before?: number) {
    const query = { state, ...(before !== undefined && { before: String(before) }) };
    return (await (await api.api.orders.$get({ query })).json()).orders;
}

async function searchOrders(typed: string) {
    return (await (await api.api.orders.search.$get({ query: { q: typed } })).json()).orders;
}

async function loadCounts() {
    return (await (await api.api.orders.counts.$get()).json()).counts;
}

export async function loadOrdersPage(address: string) {
    const { searchParams } = new URL(address);
    const typed = searchParams.get('q')?.trim() ?? '';
    const state = orderStates.find((known) => known === searchParams.get('state')) ?? 'new';
    if (typed) return { typed, state, orders: await searchOrders(typed), counts: {} };
    const [orders, counts] = await Promise.all([loadOrders(state), loadCounts()]);
    return { typed, state, orders, counts };
}

export async function loadOrder(id = '') {
    return (await (await api.api.orders[':id'].$get({ param: { id } })).json()).order;
}

export async function loadNewOrder() {
    const { shop } = await loadShop();
    return { deliveryFee: shop?.deliveryFee ?? 0 };
}

export async function loadVariants(ids: number[]) {
    const response = await api.api.products.variants.$get({ query: { ids: ids.join(',') } });
    return (await response.json()).variants;
}

export async function findVariants(typed: string) {
    return (await (await api.api.products.variants.search.$get({ query: { q: typed } })).json()).variants;
}

export type NewOrder = Parameters<typeof api.api.orders.$post>[0]['json'];

export async function confirmOrder(order: NewOrder) {
    return (await api.api.orders.$post({ json: order })).json();
}

export type ListedOrder = Awaited<ReturnType<typeof loadOrders>>[number];
export type Order = Awaited<ReturnType<typeof loadOrder>>;
export type SaleVariant = Awaited<ReturnType<typeof loadVariants>>[number];
