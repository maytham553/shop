import { accountLanguageSchema } from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { setLanguage } from './users.ts';

export function accountRoutes(db: Database) {
    return new Hono()
        .get(
            '/',
            defineHandler((c) => ({ user: c.var.user })),
        )
        .put(
            '/language',
            defineHandler({ json: accountLanguageSchema })(async (c, { json }) => {
                await setLanguage(db, c.var.user.id, json.language);
            }),
        );
}
