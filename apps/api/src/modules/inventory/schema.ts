import type { EntryKind } from '@shop/contracts';
import { bigint, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { historyColumns, products, variants } from '../catalog/schema.ts';

export const batches = pgTable(
    'batches',
    {
        ...historyColumns(),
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
        batchId: integer('batch_id')
            .notNull()
            .references(() => batches.id),
        variantId: integer('variant_id')
            .notNull()
            .references(() => variants.id),
        kind: text().$type<EntryKind>().notNull(),
        quantity: integer().notNull(),
        orderNumber: integer('order_number'),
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
        batchId: integer('batch_id')
            .notNull()
            .references(() => batches.id),
        oldPrice: bigint('old_price', { mode: 'number' }).notNull(),
        newPrice: bigint('new_price', { mode: 'number' }).notNull(),
    },
    (table) => [index().on(table.batchId)],
);
