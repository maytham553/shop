import type { OrderChange, OrderKind, OrderState } from '@shop/contracts';
import { bigint, index, integer, pgTable, text, unique } from 'drizzle-orm/pg-core';
import { historyColumns } from '../../db/history.ts';
import { variants } from '../catalog/schema.ts';
import { users } from '../users/schema.ts';

export const orders = pgTable(
    'orders',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity({ startWith: 1001 }),
        code: text().notNull().unique(),
        version: integer().notNull().default(1),
        kind: text().$type<OrderKind>().notNull(),
        state: text().$type<OrderState>().notNull(),
        phone: text(),
        place: text(),
        price: bigint({ mode: 'number' }).notNull(),
        deliveryFee: bigint('delivery_fee', { mode: 'number' }).notNull().default(0),
    },
    (table) => [index().on(table.state, table.id)],
);

export const orderLines = pgTable(
    'order_lines',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        orderNumber: integer('order_number')
            .notNull()
            .references(() => orders.id),
        variantId: integer('variant_id')
            .notNull()
            .references(() => variants.id),
        name: text().notNull(),
        label: text().notNull(),
        price: bigint({ mode: 'number' }).notNull(),
        quantity: integer().notNull(),
    },
    (table) => [unique().on(table.orderNumber, table.variantId)],
);

export const orderHistory = pgTable(
    'order_history',
    {
        ...historyColumns(),
        userId: integer('user_id')
            .notNull()
            .references(() => users.id),
        orderNumber: integer('order_number')
            .notNull()
            .references(() => orders.id),
        kind: text().$type<OrderChange>().notNull(),
        oldPrice: bigint('old_price', { mode: 'number' }),
        newPrice: bigint('new_price', { mode: 'number' }),
    },
    (table) => [index().on(table.orderNumber, table.id)],
);
