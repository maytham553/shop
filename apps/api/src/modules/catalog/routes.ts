import {
    batchParamSchema,
    cartVariantsSchema,
    countsSchema,
    idParamSchema,
    newProductSchema,
    pictureUploadSchema,
    productChangesSchema,
    productPageSchema,
    productSearchPageSchema,
    productSearchSchema,
    saleVariantsSchema,
    stockInSchema,
    wholesaleSchema,
} from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import type { Storage } from '../../pictures/storage.ts';
import { limitPicture } from '../../pictures/upload.ts';
import { correctWholesale } from '../inventory/index.ts';
import { getProduct, getProductToEdit, listDeletedProducts, listProducts, withStock } from './catalog.ts';
import { addPicture, addProduct, changeProduct, deleteProduct, restoreProduct } from './editing.ts';
import { listHistory } from './history.ts';
import { getPublicProduct, listCartVariants, listPublicProducts, searchPublicProducts } from './public.ts';
import { findSaleVariants, listSaleVariants } from './sale.ts';
import { findProducts } from './search.ts';
import { addProductStock, correctProductCounts, getBatch } from './stock.ts';

export function publicCatalogRoutes(db: Database) {
    return new Hono()
        .get(
            '/',
            defineHandler({ query: productPageSchema })(async (_c, { query }) => listPublicProducts(db, query.before)),
        )
        .get(
            '/search',
            defineHandler({ query: productSearchPageSchema })(async (_c, { query }) =>
                searchPublicProducts(db, query.q, query.before),
            ),
        )
        .get(
            '/variants',
            defineHandler({ query: cartVariantsSchema })(async (_c, { query }) => ({
                variants: await listCartVariants(db, query.ids),
            })),
        )
        .get(
            '/:id',
            defineHandler({ param: idParamSchema })(async (_c, { param }) => ({
                product: await getPublicProduct(db, param.id),
            })),
        );
}

export function catalogRoutes(db: Database) {
    return new Hono()
        .get(
            '/',
            defineHandler({ query: productPageSchema })(async (c, { query }) => ({
                products: await listProducts(db, c.var.user.role, query.before),
            })),
        )
        .get(
            '/search',
            defineHandler({ query: productSearchPageSchema })(async (c, { query }) => {
                const { products } = await findProducts(db, query.q, query.before);
                return { products: await withStock(db, products, c.var.user.role) };
            }),
        )
        .get(
            '/variants',
            defineHandler({ query: saleVariantsSchema })(async (_c, { query }) => ({
                variants: await listSaleVariants(db, query.ids),
            })),
        )
        .get(
            '/variants/search',
            defineHandler({ query: productSearchSchema })(async (_c, { query }) => findSaleVariants(db, query.q)),
        )
        .get(
            '/:id',
            defineHandler({ param: idParamSchema })(async (c, { param }) => ({
                product: await getProduct(db, param.id, c.var.user.role),
            })),
        )
        .get(
            '/:id/history',
            defineHandler({ param: idParamSchema, query: productPageSchema })(async (c, { param, query }) => ({
                history: await listHistory(db, param.id, c.var.user.role, query.before),
            })),
        );
}

export function mainCatalogRoutes(db: Database, storage: Storage) {
    return new Hono()
        .post(
            '/pictures',
            defineHandler({ query: pictureUploadSchema })(limitPicture, async (c, { query }) =>
                addPicture(db, storage, Buffer.from(await c.req.arrayBuffer()), query.productId),
            ),
        )
        .post(
            '/',
            defineHandler({ json: newProductSchema })(async (_c, { json }) => {
                await addProduct(db, json);
            }),
        )
        .get(
            '/deleted',
            defineHandler({ query: productPageSchema })(async (_c, { query }) => ({
                products: await listDeletedProducts(db, query.before),
            })),
        )
        .get(
            '/:id',
            defineHandler({ param: idParamSchema })(async (_c, { param }) => ({
                product: await getProductToEdit(db, param.id),
            })),
        )
        .put(
            '/:id',
            defineHandler({ param: idParamSchema, json: productChangesSchema })(async (c, { param, json }) => {
                await changeProduct(db, param.id, json, c.var.user.id);
            }),
        )
        .delete(
            '/:id',
            defineHandler({ param: idParamSchema })(async (c, { param }) => {
                await deleteProduct(db, param.id, c.var.user.id);
            }),
        )
        .post(
            '/:id/restore',
            defineHandler({ param: idParamSchema })(async (_c, { param }) => {
                await restoreProduct(db, param.id);
            }),
        )
        .post(
            '/:id/stock',
            defineHandler({ param: idParamSchema, json: stockInSchema })(async (c, { param, json }) => {
                await addProductStock(db, param.id, json, c.var.user.id);
            }),
        )
        .post(
            '/:id/counts',
            defineHandler({ param: idParamSchema, json: countsSchema })(async (c, { param, json }) => {
                await correctProductCounts(db, param.id, json, c.var.user.id);
            }),
        )
        .get(
            '/:id/stock/:batchId',
            defineHandler({ param: batchParamSchema })(async (_c, { param }) => ({
                batch: await getBatch(db, param.id, param.batchId),
            })),
        )
        .put(
            '/:id/stock/:batchId',
            defineHandler({ param: batchParamSchema, json: wholesaleSchema })(async (c, { param, json }) => {
                await correctWholesale(db, param.id, param.batchId, json.price, c.var.user.id);
            }),
        );
}
