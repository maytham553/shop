import { sql } from 'drizzle-orm';
import { integer, pgSequence, timestamp } from 'drizzle-orm/pg-core';

export const historyIds = pgSequence('history_ids');

export function historyColumns() {
    return {
        id: integer()
            .primaryKey()
            .default(sql`nextval('history_ids')`),
        at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    };
}
