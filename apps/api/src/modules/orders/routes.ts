import { idParamSchema, newOrderSchema, orderPageSchema, orderSearchSchema } from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { confirmOrder } from './orders.ts';
import { countOrders, getOrder, listOrders, searchOrders } from './reading.ts';

export function orderRoutes(db: Database) {
    return new Hono()
        .get(
            '/',
            defineHandler({ query: orderPageSchema })(async (_c, { query }) => ({
                orders: await listOrders(db, query.state, query.before),
            })),
        )
        .post(
            '/',
            defineHandler({ json: newOrderSchema })(async (c, { json }) => confirmOrder(db, json, c.var.user.id)),
        )
        .get(
            '/counts',
            defineHandler(async () => ({ counts: await countOrders(db) })),
        )
        .get(
            '/search',
            defineHandler({ query: orderSearchSchema })(async (_c, { query }) => ({
                orders: await searchOrders(db, query.q),
            })),
        )
        .get(
            '/:id',
            defineHandler({ param: idParamSchema })(async (c, { param }) => ({
                order: await getOrder(db, param.id, c.var.user.role),
            })),
        );
}
