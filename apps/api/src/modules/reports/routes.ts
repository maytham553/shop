import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { getReport } from './reports.ts';

export function mainReportRoutes(db: Database) {
    return new Hono().get(
        '/',
        defineHandler(async () => ({ report: await getReport(db) })),
    );
}
