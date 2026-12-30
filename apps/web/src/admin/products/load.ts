import { productSearchSchema } from '@shop/contracts';
import { api } from '../../shared/api.ts';
import { loadTree } from '../categories/load.ts';

const pageAfter = (before?: number) => ({ query: before === undefined ? {} : { before: String(before) } });

export async function loadProducts(before?: number) {
    return (await (await api.api.products.$get(pageAfter(before))).json()).products;
}

export async function searchProducts(typed: string, before?: number) {
    const query = { q: typed, ...pageAfter(before).query };
    return (await (await api.api.products.search.$get({ query })).json()).products;
}

export async function findScanned(text: string) {
    if (!productSearchSchema.safeParse({ q: text }).success) return null;
    const [found] = await searchProducts(text);
    return found?.variant ? { productId: found.id, variantId: found.variant.id } : null;
}

export async function loadProductsPage(address: string) {
    const typed = new URL(address).searchParams.get('q')?.trim() ?? '';
    if (!typed) return { typed, products: await loadProducts() };
    return { typed, products: await searchProducts(typed) };
}

export async function loadDeletedProducts(before?: number) {
    return (await (await api.api.main.products.deleted.$get(pageAfter(before))).json()).products;
}

export async function loadProduct(id = '') {
    return (await (await api.api.products[':id'].$get({ param: { id } })).json()).product;
}

export async function loadHistory(id: string, before?: number) {
    const response = await api.api.products[':id'].history.$get({ param: { id }, ...pageAfter(before) });
    return (await response.json()).history;
}

export async function loadProductPage(id = '') {
    const [product, history] = await Promise.all([loadProduct(id), loadHistory(id)]);
    return { product, history };
}

export async function loadBatch(id = '', batchId = '') {
    const batch = api.api.main.products[':id'].stock[':batchId'].$get({ param: { id, batchId } });
    const [product, response] = await Promise.all([loadProduct(id), batch]);
    return { product, batch: (await response.json()).batch };
}

async function loadFullProduct(id: string) {
    return (await (await api.api.main.products[':id'].$get({ param: { id } })).json()).product;
}

export async function loadProductToEdit(id = '') {
    const [product, tree] = await Promise.all([loadFullProduct(id), loadTree()]);
    return { product, tree };
}

export async function loadService(id = '') {
    return (await (await api.api.main.services[':id'].$get({ param: { id } })).json()).service;
}

export type ListedProduct = Awaited<ReturnType<typeof searchProducts>>[number];
export type Product = Awaited<ReturnType<typeof loadProduct>>;
export type HistoryRow = Awaited<ReturnType<typeof loadHistory>>[number];
export type ProductToEdit = Awaited<ReturnType<typeof loadFullProduct>>;
