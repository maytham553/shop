import type { AccentColor, InvoicePaper } from '@shop/contracts';
import { bigint, boolean, integer, pgTable, text } from 'drizzle-orm/pg-core';

export const shopSettings = pgTable('shop_settings', {
    id: integer().primaryKey(),
    name: text().notNull(),
    about: text(),
    language: text().notNull(),
    adminLanguage: text('admin_language').notNull(),
    currency: text().notNull(),
    currencyDecimals: integer('currency_decimals').notNull(),
    currencyLocked: boolean('currency_locked').notNull().default(false),
    timeZone: text('time_zone').notNull(),
    whatsapp: text().notNull(),
    logo: text(),
    accent: text().$type<AccentColor>().notNull().default('blue'),
    deliveryFee: bigint('delivery_fee', { mode: 'number' }).notNull().default(0),
    cancelDays: integer('cancel_days').notNull().default(3),
    invoicePaper: text('invoice_paper').$type<InvoicePaper>().notNull().default('a4'),
});
