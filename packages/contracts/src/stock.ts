import { z } from './zod.ts';
import { idInAddressSchema, idParamSchema, idSchema } from './ids.ts';
import { priceSchema } from './prices.ts';
import { optionalText } from './texts.ts';

export const stockLimits = { quantity: 100_000, note: 200 } as const;

export const lowStock = 3;

export const quantitySchema = z.int().nonnegative().max(stockLimits.quantity);

export function eachVariantOnce(lines: { variantId: number }[]) {
    return new Set(lines.map(({ variantId }) => variantId)).size === lines.length;
}

export const stockInSchema = z.object({
    code: z.uuid(),
    price: priceSchema,
    note: optionalText(stockLimits.note),
    lines: z
        .array(z.object({ variantId: idSchema, quantity: quantitySchema.positive() }))
        .min(1)
        .refine(eachVariantOnce),
});

export const countsSchema = z.object({
    note: optionalText(stockLimits.note),
    lines: z
        .array(z.object({ variantId: idSchema, recorded: z.int(), counted: quantitySchema }))
        .refine(eachVariantOnce),
});

export const lowPageSchema = z.object({
    left: z.coerce.number<string>().pipe(quantitySchema),
    after: idInAddressSchema,
});

export const wholesaleSchema = z.object({ price: priceSchema });

export const batchParamSchema = idParamSchema.extend({ batchId: idInAddressSchema });

export type StockIn = z.infer<typeof stockInSchema>;
export type Counts = z.infer<typeof countsSchema>;
export type LowPage = z.infer<typeof lowPageSchema>;
export type EntryKind = 'in' | 'sale' | 'return' | 'fix';
