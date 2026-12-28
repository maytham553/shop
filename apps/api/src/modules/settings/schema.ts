import { integer, pgTable, text } from 'drizzle-orm/pg-core';

export const shopSettings = pgTable('shop_settings', {
    id: integer().primaryKey(),
    name: text().notNull(),
    language: text().notNull(),
    currency: text().notNull(),
    whatsapp: text().notNull(),
});
