import { api } from '../../shared/api.ts';

const pageAfter = (before?: number) => ({ query: before === undefined ? {} : { before: String(before) } });

export async function loadProducts(before?: number) {
    return (await (await api.api.products.$get(pageAfter(before))).json()).products;
}

export async function loadDeletedProducts(before?: number) {
    return (await (await api.api.main.products.deleted.$get(pageAfter(before))).json()).products;
}

export async function loadProduct(id = '') {
    return (await (await api.api.products[':id'].$get({ param: { id } })).json()).product;
}

export async function loadProductToEdit(id = '') {
    return (await (await api.api.main.products[':id'].$get({ param: { id } })).json()).product;
}

export type ProductToEdit = Awaited<ReturnType<typeof loadProductToEdit>>;
