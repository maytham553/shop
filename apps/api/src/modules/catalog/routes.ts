import { pictureUploadSchema } from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import type { Storage } from '../../pictures/storage.ts';
import { limitPicture } from '../../pictures/upload.ts';
import { addPicture } from './catalog.ts';

export function mainCatalogRoutes(db: Database, storage: Storage) {
    return new Hono().post(
        '/pictures',
        defineHandler({ query: pictureUploadSchema })(limitPicture, async (c, { query }) =>
            addPicture(db, storage, Buffer.from(await c.req.arrayBuffer()), query.productId),
        ),
    );
}
