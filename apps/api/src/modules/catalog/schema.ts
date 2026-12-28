import { isNull, sql } from 'drizzle-orm';
import { bigint, index, integer, pgSequence, pgTable, text, timestamp, unique, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from '../users/schema.ts';

export const productIds = pgSequence('product_ids');

export const historyIds = pgSequence('history_ids');

export function historyColumns() {
    return {
        id: integer()
            .primaryKey()
            .default(sql`nextval('history_ids')`),
        userId: integer('user_id')
            .notNull()
            .references(() => users.id),
        at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    };
}

export const products = pgTable('products', {
    id: integer().primaryKey(),
    version: integer().notNull().default(1),
    name: text().notNull(),
    price: bigint({ mode: 'number' }).notNull(),
    description: text(),
    optionName: text('option_name'),
    searchWords: text('search_words'),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    deletedBy: integer('deleted_by').references(() => users.id),
});

export const colors = pgTable(
    'colors',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        productId: integer('product_id')
            .notNull()
            .references(() => products.id),
        name: text(),
        picture: text().notNull(),
        deletedAt: timestamp('deleted_at', { withTimezone: true }),
    },
    (table) => [index().on(table.productId)],
);

export const optionValues = pgTable(
    'option_values',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        productId: integer('product_id')
            .notNull()
            .references(() => products.id),
        name: text().notNull(),
        deletedAt: timestamp('deleted_at', { withTimezone: true }),
    },
    (table) => [index().on(table.productId)],
);

export const variants = pgTable(
    'variants',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        colorId: integer('color_id')
            .notNull()
            .references(() => colors.id),
        valueId: integer('value_id').references(() => optionValues.id),
        barcode: text(),
        deletedAt: timestamp('deleted_at', { withTimezone: true }),
    },
    (table) => [
        unique().on(table.colorId, table.valueId).nullsNotDistinct(),
        uniqueIndex('variants_live_barcode').on(table.barcode).where(isNull(table.deletedAt)),
    ],
);

export const priceChanges = pgTable(
    'price_changes',
    {
        ...historyColumns(),
        productId: integer('product_id')
            .notNull()
            .references(() => products.id),
        oldPrice: bigint('old_price', { mode: 'number' }).notNull(),
        newPrice: bigint('new_price', { mode: 'number' }).notNull(),
    },
    (table) => [index().on(table.productId, table.id)],
);
