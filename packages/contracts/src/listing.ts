import { z } from './zod.ts';
import { idInAddressSchema } from './ids.ts';
import { productLimits } from './products.ts';
import { textSchema } from './texts.ts';

export const listingSchema = z.object({
    q: textSchema
        .max(productLimits.search)
        .transform((typed) => typed || undefined)
        .optional(),
    before: idInAddressSchema.optional(),
});

export type Listing = z.infer<typeof listingSchema>;

export function listingQuery({ q, before }: Listing) {
    return { ...(q && { q }), ...(before && { before: String(before) }) };
}

export function listingAddress(listing: Listing) {
    const query = new URLSearchParams(listingQuery(listing)).toString();
    return query ? `/?${query}` : '/';
}
