import type { App } from '@shop/api/app';
import { listingQuery, type Listing } from '@shop/contracts';
import { hc } from 'hono/client';

export type CallApi = (path: string) => Response | Promise<Response>;

export class RefusedError extends Error {}

async function read<T>(call: Promise<{ ok: boolean; status: number; json: () => Promise<T> }>) {
    const response = await call;
    if (response.ok) return response.json();
    if (response.status === 404 || response.status === 400) throw new RefusedError();
    throw new Error(`The API answered ${String(response.status)}`);
}

export function storeApi(callApi: CallApi) {
    const { shop, products } = hc<App>('/', {
        fetch: async (path: RequestInfo | URL) => callApi(path as string),
    }).api.public;
    return {
        shop: () => read(shop.$get()),
        products: (listing: Listing) => read(products.$get({ query: listingQuery(listing) })),
        cartVariants: (ids: string) => read(products.variants.$get({ query: { ids } })),
        product: (id: string) => read(products[':id'].$get({ param: { id } })),
    };
}

export type StoreApi = ReturnType<typeof storeApi>;
type ListPage = Awaited<ReturnType<StoreApi['products']>>;
export type ListedProduct = ListPage['products'][number];
export type Category = ListPage['row'][number];
export type CartVariant = Awaited<ReturnType<StoreApi['cartVariants']>>['variants'][number];
export type Product = Awaited<ReturnType<StoreApi['product']>>['product'];
