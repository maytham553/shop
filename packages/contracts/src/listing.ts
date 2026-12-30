import { z } from './zod.ts';
import { idInAddressSchema } from './ids.ts';
import { productLimits } from './products.ts';
import { textSchema } from './texts.ts';

export const listingSchema = z.object({
    q: textSchema
        .max(productLimits.search)
        .transform((typed) => typed || undefined)
        .optional(),
    category: idInAddressSchema.optional(),
    before: idInAddressSchema.optional(),
});

export type Listing = z.infer<typeof listingSchema>;
