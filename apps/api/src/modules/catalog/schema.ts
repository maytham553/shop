import { pgSequence } from 'drizzle-orm/pg-core';

export const productIds = pgSequence('product_ids');
