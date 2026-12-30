import type { ProductKind } from '@shop/contracts';
import { isNull, sql } from 'drizzle-orm';
import {
    bigint,
    index,
    integer,
    pgSequence,
    pgTable,
    text,
    timestamp,
    unique,
    uniqueIndex,
    type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { historyColumns } from '../../db/history.ts';
import { users } from '../users/schema.ts';

export const productIds = pgSequence('product_ids');

export const categories = pgTable(
    'categories',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        parentId: integer('parent_id').references((): AnyPgColumn => categories.id),
        name: text().notNull(),
        picture: text(),
        position: integer().notNull(),
    },
    (table) => [
        uniqueIndex('categories_name_in_place').on(sql`coalesce(${table.parentId}, 0)`, sql`lower(${table.name})`),
    ],
);

export const products = pgTable(
    'products',
    {
        id: integer().primaryKey(),
        version: integer().notNull().default(1),
        kind: text().$type<ProductKind>().notNull().default('public'),
        name: text().notNull(),
        price: bigint({ mode: 'number' }).notNull(),
        description: text(),
        optionName: text('option_name'),
        searchWords: text('search_words'),
        categoryId: integer('category_id').references(() => categories.id),
        searchText: text('search_text')
            .notNull()
            .generatedAlwaysAs(sql`simple_text(name || ' ' || coalesce(search_words, ''))`),
        deletedAt: timestamp('deleted_at', { withTimezone: true }),
        deletedBy: integer('deleted_by').references(() => users.id),
    },
    (table) => [index().using('gin', table.searchText.op('gin_trgm_ops'))],
);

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
        userId: integer('user_id')
            .notNull()
            .references(() => users.id),
        productId: integer('product_id')
            .notNull()
            .references(() => products.id),
        oldPrice: bigint('old_price', { mode: 'number' }).notNull(),
        newPrice: bigint('new_price', { mode: 'number' }).notNull(),
    },
    (table) => [index().on(table.productId, table.id)],
);
