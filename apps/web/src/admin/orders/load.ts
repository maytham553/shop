import { orderStates, type OrderState, type Role, type Settlement } from '@shop/contracts';
import { redirect } from 'react-router';
import { api, ApiError } from '../../shared/api.ts';
import { findScanned } from '../products/load.ts';
import { loadLocale } from '../../shared/locale.ts';
import { loadShop } from '../../shared/shop.ts';

export async function loadOrders(state: OrderState, before?: number) {
    const query = { state, ...(before !== undefined && { before: String(before) }) };
    return (await (await api.api.orders.$get({ query })).json()).orders;
}

export async function searchOrders(typed: string, before?: number) {
    const query = { q: typed, ...(before !== undefined && { before: String(before) }) };
    return (await (await api.api.orders.search.$get({ query })).json()).orders;
}

async function loadOwed() {
    return (await (await api.api.main.orders.owed.$get()).json()).orders;
}

export async function moveOrders(state: Settlement['state'], orders: Settlement['orders']) {
    return (await (await api.api.main.orders.state.$post({ json: { state, orders } })).json()).orders;
}

async function loadCounts() {
    return (await (await api.api.orders.counts.$get()).json()).counts;
}

export async function loadOrdersPage(address: string, role: Role) {
    const { searchParams } = new URL(address);
    const typed = searchParams.get('q')?.trim() ?? '';
    const state = orderStates.find((known) => known === searchParams.get('state')) ?? 'new';
    if (typed) return { typed, state, orders: await searchOrders(typed), owed: null, counts: {} };
    const settles = role === 'main' && state === 'delivered';
    const [orders, owed, counts] = await Promise.all([
        settles ? [] : loadOrders(state),
        settles ? loadOwed() : null,
        loadCounts(),
    ]);
    return { typed, state, orders, owed, counts };
}

export async function loadOrder(id = '') {
    return (await (await api.api.orders[':id'].$get({ param: { id } })).json()).order;
}

export async function loadOrderToEdit(id?: string) {
    const order = await loadOrder(id);
    if (!order.editable) return redirect(`/orders/${String(order.id)}`);
    return { order, variants: await loadVariants(order.lines.map(({ variantId }) => variantId)) };
}

export async function loadInvoice(id?: string) {
    const [order, { shop }] = await Promise.all([loadOrder(id), loadShop()]);
    if (!shop || order.state === 'cancelled') throw new ApiError('not_found');
    return { order, shop, locale: await loadLocale(shop.language) };
}

export async function loadVariants(ids: number[]) {
    const response = await api.api.products.variants.$get({ query: { ids: ids.join(',') } });
    return (await response.json()).variants;
}

export async function findVariants(typed: string) {
    return (await api.api.products.variants.search.$get({ query: { q: typed } })).json();
}

export async function findScannedVariant(text: string) {
    const scanned = await findScanned(text);
    if (!scanned) return null;
    const [variant] = await loadVariants([scanned.variantId]);
    return variant ?? null;
}

export type NewOrder = Parameters<typeof api.api.orders.$post>[0]['json'];

export async function confirmOrder(order: NewOrder) {
    return (await api.api.orders.$post({ json: order })).json();
}

type OrderEdit = Parameters<(typeof api.api.orders)[':id']['$put']>[0]['json'];

export async function editOrder(id: number, edit: OrderEdit) {
    await api.api.orders[':id'].$put({ param: { id: String(id) }, json: edit });
}

export async function changeState({ id, version }: Order, state: OrderState) {
    await api.api.orders[':id'].state.$post({ param: { id: String(id) }, json: { version, state } });
}

export type ListedOrder = Awaited<ReturnType<typeof loadOrders>>[number];
export type OwedOrder = Awaited<ReturnType<typeof loadOwed>>[number];
export type Order = Awaited<ReturnType<typeof loadOrder>>;
export type Invoice = Awaited<ReturnType<typeof loadInvoice>>;
export type EditedOrder = Exclude<Awaited<ReturnType<typeof loadOrderToEdit>>, Response>;
export type SaleVariant = Awaited<ReturnType<typeof loadVariants>>[number];
