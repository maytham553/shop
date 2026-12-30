import { z } from './zod.ts';
import { cartLimits } from './cart-link.ts';
import { idInAddressSchema, idSchema } from './ids.ts';
import { readLabelLink } from './label-link.ts';
import { plainCode } from './plain-code.ts';
import { priceSchema } from './prices.ts';
import { optionalText, textSchema } from './texts.ts';

export const productLimits = {
    name: 120,
    description: 5000,
    optionName: 40,
    searchWords: 500,
    barcode: 64,
    colorName: 40,
    colors: 20,
    values: 20,
    search: 200,
} as const;

const goodsKinds = ['public', 'hidden'] as const;

interface Option {
    name: string | null;
    deleted: boolean;
}

export function sameName(a: string | null, b: string | null) {
    const plain = (name: string | null) => (name ?? '').trim().toLowerCase();
    return plain(a) === plain(b);
}

function fitTogether(options: Option[], max: number) {
    const kept = options.filter(({ deleted }) => !deleted);
    return (
        kept.length <= max &&
        kept.every(({ name }, index) => kept.findIndex((other) => sameName(other.name, name)) === index)
    );
}

export const barcodeSchema = z
    .string()
    .transform(plainCode)
    .refine((code) => !readLabelLink(code))
    .pipe(optionalText(productLimits.barcode));

const colorsSchema = z
    .array(
        z.object({
            id: idSchema.optional(),
            name: optionalText(productLimits.colorName),
            picture: z.string().regex(/^products\/\d+\/[\da-f]{12}$/),
            deleted: z.boolean(),
        }),
    )
    .refine((colors) => fitTogether(colors, productLimits.colors))
    .refine((colors) => {
        const kept = colors.filter(({ deleted }) => !deleted);
        return kept.length === 1 || (kept.length > 1 && kept.every(({ name }) => name));
    });

const valuesSchema = z
    .array(
        z.object({
            id: idSchema.optional(),
            name: textSchema.min(1).max(productLimits.optionName),
            deleted: z.boolean(),
        }),
    )
    .refine((values) => fitTogether(values, productLimits.values));

const productSchema = z.object({
    name: textSchema.min(1).max(productLimits.name),
    price: priceSchema,
    description: optionalText(productLimits.description),
    optionName: optionalText(productLimits.optionName),
    searchWords: optionalText(productLimits.searchWords),
    categoryId: idSchema.nullable(),
    kind: z.enum(goodsKinds),
    colors: colorsSchema,
    values: valuesSchema,
});

function namesItsOption({ optionName, values }: Pick<z.infer<typeof productSchema>, 'optionName' | 'values'>) {
    return optionName !== null || values.every(({ deleted }) => deleted);
}

export const newProductSchema = productSchema
    .extend({ id: idSchema, currency: textSchema, barcode: barcodeSchema })
    .refine(namesItsOption);

export const productChangesSchema = productSchema
    .extend({
        version: z.int(),
        barcodes: z.array(z.object({ variantId: idSchema, barcode: barcodeSchema })),
        hidePieces: z.boolean(),
    })
    .refine(namesItsOption);

export const serviceSchema = z.object({ name: textSchema.min(1).max(productLimits.name) });

export const newServiceSchema = serviceSchema.extend({ currency: textSchema });

export const productPageSchema = z.object({ before: idInAddressSchema.optional() });

export const productSearchSchema = z.object({ q: textSchema.min(1).max(productLimits.search) });

export const productSearchPageSchema = productSearchSchema.extend(productPageSchema.shape);

export const saleVariantsSchema = z.object({
    ids: z
        .string()
        .transform((ids) => ids.split(','))
        .pipe(z.array(idInAddressSchema)),
});

export const cartVariantsSchema = saleVariantsSchema.refine(({ ids }) => ids.length <= cartLimits.variants);

export type GoodsKind = (typeof goodsKinds)[number];
export type ProductKind = GoodsKind | 'service';
export type NewProduct = z.infer<typeof newProductSchema>;
export type NewService = z.infer<typeof newServiceSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type ProductChanges = z.infer<typeof productChangesSchema>;
