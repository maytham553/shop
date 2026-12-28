import type { Role } from '@shop/contracts';
import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    email: text().notNull().unique(),
    googleId: text('google_id').unique(),
    name: text(),
    role: text().$type<Role>().notNull(),
    language: text(),
    bannedAt: timestamp('banned_at', { withTimezone: true }),
});

export const sessions = pgTable('sessions', {
    tokenHash: text('token_hash').primaryKey(),
    userId: integer('user_id')
        .notNull()
        .references(() => users.id),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});
