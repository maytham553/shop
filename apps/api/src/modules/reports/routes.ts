import { lowPageSchema } from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { getNextLow, getReport } from './reports.ts';

export function mainReportRoutes(db: Database) {
    return new Hono()
        .get(
            '/',
            defineHandler(async () => ({ report: await getReport(db) })),
        )
        .get(
            '/low',
            defineHandler({ query: lowPageSchema })(async (_c, { query }) => ({ low: await getNextLow(db, query) })),
        );
}
