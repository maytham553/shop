import type { EntryKind } from '@shop/contracts';
import { bigint, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { historyColumns } from '../../db/history.ts';
import { products, variants } from '../catalog/schema.ts';
import { orders } from '../orders/schema.ts';
import { users } from '../users/schema.ts';

export const batches = pgTable(
    'batches',
    {
        ...historyColumns(),
        userId: integer('user_id')
            .notNull()
            .references(() => users.id),
        code: uuid().notNull().unique(),
        productId: integer('product_id')
            .notNull()
            .references(() => products.id),
        price: bigint({ mode: 'number' }).notNull(),
        note: text(),
    },
    (table) => [index().on(table.productId, table.at, table.id)],
);

export const entries = pgTable(
    'entries',
    {
        ...historyColumns(),
        userId: integer('user_id')
            .notNull()
            .references(() => users.id),
        batchId: integer('batch_id')
            .notNull()
            .references(() => batches.id),
        variantId: integer('variant_id')
            .notNull()
            .references(() => variants.id),
        kind: text().$type<EntryKind>().notNull(),
        quantity: integer().notNull(),
        orderNumber: integer('order_number').references(() => orders.id),
        note: text(),
    },
    (table) => [
        index().on(table.variantId, table.batchId, table.quantity),
        index().on(table.batchId),
        index().on(table.orderNumber),
    ],
);

export const wholesaleChanges = pgTable(
    'wholesale_changes',
    {
        ...historyColumns(),
        userId: integer('user_id')
            .notNull()
            .references(() => users.id),
        batchId: integer('batch_id')
            .notNull()
            .references(() => batches.id),
        oldPrice: bigint('old_price', { mode: 'number' }).notNull(),
        newPrice: bigint('new_price', { mode: 'number' }).notNull(),
    },
    (table) => [index().on(table.batchId)],
);
