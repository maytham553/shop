import { shopSettingsSchema, shopSetupSchema } from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { savePicture } from '../../pictures/pictures.ts';
import type { Storage } from '../../pictures/storage.ts';
import { limitPicture } from '../../pictures/upload.ts';
import { currencies } from './currencies.ts';
import { changeSettings, getSettings, getShop, setUpShop } from './settings.ts';

export function publicSettingsRoutes(db: Database, picturesUrl: string) {
    return new Hono().get(
        '/',
        defineHandler(async () => ({ shop: await getShop(db), picturesUrl })),
    );
}

export function mainSettingsRoutes(db: Database, storage: Storage) {
    return new Hono()
        .get(
            '/',
            defineHandler(async () => ({ settings: await getSettings(db) })),
        )
        .put(
            '/',
            defineHandler({ json: shopSettingsSchema })(async (_c, { json }) => {
                await changeSettings(db, json);
            }),
        )
        .post(
            '/setup',
            defineHandler({ json: shopSetupSchema })(async (c, { json }) => {
                if (!c.var.user.isOwner) throw new AppError('not_found');
                await setUpShop(db, json);
            }),
        )
        .get(
            '/currencies',
            defineHandler(() => ({ currencies })),
        )
        .post(
            '/logo',
            defineHandler(limitPicture, async (c) => ({
                logo: await savePicture(storage, 'shop', Buffer.from(await c.req.arrayBuffer())),
            })),
        );
}
