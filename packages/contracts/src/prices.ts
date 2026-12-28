import { z } from './zod.ts';

export const priceSchema = z.int().nonnegative().max(10_000_000_000);
