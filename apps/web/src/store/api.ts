import type { App } from '@shop/api/app';
import { hc } from 'hono/client';

export type CallApi = (path: string) => Response | Promise<Response>;

export class RefusedError extends Error {}

async function read<T>(call: Promise<{ ok: boolean; status: number; json: () => Promise<T> }>) {
    const response = await call;
    if (response.ok) return response.json();
    if (response.status === 404 || response.status === 400) throw new RefusedError();
    throw new Error(`The API answered ${String(response.status)}`);
}

const pageAfter = (before: string | null) => (before === null ? {} : { before });

export function storeApi(callApi: CallApi) {
    const { shop, products } = hc<App>('/', {
        fetch: async (path: RequestInfo | URL) => callApi(path as string),
    }).api.public;
    return {
        shop: () => read(shop.$get()),
        products: (before: string | null) => read(products.$get({ query: pageAfter(before) })),
        search: (q: string, before: string | null) =>
            read(products.search.$get({ query: { q, ...pageAfter(before) } })),
        cartVariants: (ids: string) => read(products.variants.$get({ query: { ids } })),
        product: (id: string) => read(products[':id'].$get({ param: { id } })),
    };
}

export type StoreApi = ReturnType<typeof storeApi>;
export type ListedProduct = Awaited<ReturnType<StoreApi['search']>>['products'][number];
export type CartVariant = Awaited<ReturnType<StoreApi['cartVariants']>>['variants'][number];
export type Product = Awaited<ReturnType<StoreApi['product']>>['product'];
