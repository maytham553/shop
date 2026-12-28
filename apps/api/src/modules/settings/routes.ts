import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { getShop } from './settings.ts';

export function publicSettingsRoutes(db: Database, picturesUrl: string) {
    return new Hono().get(
        '/',
        defineHandler(async () => ({ shop: await getShop(db), picturesUrl })),
    );
}
