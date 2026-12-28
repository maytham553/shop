import {
    idParamSchema,
    newOrderSchema,
    orderCodeParamSchema,
    orderEditSchema,
    orderPageSchema,
    orderSearchSchema,
    orderStepSchema,
    owedSchema,
    paymentSchema,
} from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { changeState, confirmOrder, editOrder, payOwed, undoPayment } from './orders.ts';
import { countOrders, findByCode, getOrder, listOrders, readOwed, searchOrders } from './reading.ts';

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
                orders: await searchOrders(db, query.q, query.before),
            })),
        )
        .get(
            '/code/:code',
            defineHandler({ param: orderCodeParamSchema })(async (_c, { param }) => ({
                order: await findByCode(db, param.code),
            })),
        )
        .get(
            '/:id',
            defineHandler({ param: idParamSchema })(async (c, { param }) => ({
                order: await getOrder(db, param.id, c.var.user.role),
            })),
        )
        .put(
            '/:id',
            defineHandler({ param: idParamSchema, json: orderEditSchema })(async (c, { param, json }) => {
                await editOrder(db, param.id, json, c.var.user.id);
            }),
        )
        .post(
            '/:id/state',
            defineHandler({ param: idParamSchema, json: orderStepSchema })(async (c, { param, json }) => {
                await changeState(db, param.id, json, c.var.user);
            }),
        );
}

export function mainOrderRoutes(db: Database) {
    return new Hono()
        .post(
            '/owed',
            defineHandler({ json: owedSchema })(async (_c, { json }) => readOwed(db, json.excluded)),
        )
        .post(
            '/payments',
            defineHandler({ json: paymentSchema })(async (c, { json }) => payOwed(db, json, c.var.user)),
        )
        .post(
            '/payments/:id/undo',
            defineHandler({ param: idParamSchema })(async (c, { param }) => {
                await undoPayment(db, param.id, c.var.user);
            }),
        );
}
