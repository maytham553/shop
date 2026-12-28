import { pictureUploadSchema } from '@shop/contracts';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { maxPictureBytes } from '../../pictures/pictures.ts';
import type { Storage } from '../../pictures/storage.ts';
import { addPicture } from './catalog.ts';

const limitPicture = bodyLimit({
    maxSize: maxPictureBytes,
    onError: () => {
        throw new AppError('picture_too_large');
    },
});

export function mainCatalogRoutes(db: Database, storage: Storage) {
    return new Hono().post(
        '/pictures',
        defineHandler({ query: pictureUploadSchema })(limitPicture, async (c, { query }) =>
            addPicture(db, storage, Buffer.from(await c.req.arrayBuffer()), query.productId),
        ),
    );
}
