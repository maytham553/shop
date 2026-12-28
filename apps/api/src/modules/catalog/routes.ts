import {
    idParamSchema,
    newProductSchema,
    pictureUploadSchema,
    productChangesSchema,
    productPageSchema,
} from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import type { Storage } from '../../pictures/storage.ts';
import { limitPicture } from '../../pictures/upload.ts';
import { getProduct, getProductToEdit, listDeletedProducts, listProducts } from './catalog.ts';
import { addPicture, addProduct, changeProduct, deleteProduct, restoreProduct } from './editing.ts';

export function catalogRoutes(db: Database) {
    return new Hono()
        .get(
            '/',
            defineHandler({ query: productPageSchema })(async (_c, { query }) => ({
                products: await listProducts(db, query.before),
            })),
        )
        .get(
            '/:id',
            defineHandler({ param: idParamSchema })(async (c, { param }) => ({
                product: await getProduct(db, param.id, c.var.user.role),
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
        );
}
