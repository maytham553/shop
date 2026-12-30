import { bigint, date, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../users/schema.ts';

export const expenses = pgTable(
    'expenses',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        code: uuid().notNull().unique(),
        amount: bigint({ mode: 'number' }).notNull(),
        reason: text().notNull(),
        paidOn: date('paid_on').notNull(),
        userId: integer('user_id')
            .notNull()
            .references(() => users.id),
        at: timestamp({ withTimezone: true }).notNull().defaultNow(),
        cancelledBy: integer('cancelled_by').references(() => users.id),
        cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    },
    (table) => [index().on(table.paidOn)],
);
