import { categoryChangesSchema, categoryDeletionSchema, idParamSchema, newCategorySchema } from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { savePicture } from '../../pictures/pictures.ts';
import type { Storage } from '../../pictures/storage.ts';
import { limitPicture } from '../../pictures/upload.ts';
import { addCategory, changeCategory, deleteCategory, listCategories } from './categories.ts';

export function mainCategoryRoutes(db: Database, storage: Storage) {
    return new Hono()
        .get(
            '/',
            defineHandler(async () => ({ categories: await listCategories(db) })),
        )
        .post(
            '/pictures',
            defineHandler(limitPicture, async (c) => ({
                picture: await savePicture(storage, 'categories', Buffer.from(await c.req.arrayBuffer())),
            })),
        )
        .post(
            '/',
            defineHandler({ json: newCategorySchema })(async (_c, { json }) => addCategory(db, json)),
        )
        .put(
            '/:id',
            defineHandler({ param: idParamSchema, json: categoryChangesSchema })(async (_c, { param, json }) => {
                await changeCategory(db, param.id, json);
            }),
        )
        .delete(
            '/:id',
            defineHandler({ param: idParamSchema, query: categoryDeletionSchema })(async (_c, { param, query }) => {
                await deleteCategory(db, param.id, query.products);
            }),
        );
}
