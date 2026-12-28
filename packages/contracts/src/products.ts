import { z } from 'zod';
import { latinDigits } from './digits.ts';
import { idInAddressSchema, idSchema } from './ids.ts';

export const productLimits = {
    name: 120,
    description: 5000,
    optionName: 40,
    searchWords: 500,
    barcode: 64,
    colorName: 40,
    colors: 20,
    values: 20,
} as const;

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

const textSchema = z
    .string()
    .trim()
    .refine((text) => !text.includes('\0'));

function optionalText(max: number) {
    return textSchema.max(max).transform((text) => text || null);
}

const barcodeSchema = z
    .string()
    .transform((typed) => latinDigits(typed).replace(/[\s\p{C}]/gu, ''))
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
    price: z.int().nonnegative(),
    description: optionalText(productLimits.description),
    optionName: optionalText(productLimits.optionName),
    searchWords: optionalText(productLimits.searchWords),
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
    .extend({ version: z.int(), barcodes: z.array(z.object({ variantId: idSchema, barcode: barcodeSchema })) })
    .refine(namesItsOption);

export const productPageSchema = z.object({ before: idInAddressSchema.optional() });

export type NewProduct = z.infer<typeof newProductSchema>;
export type ProductChanges = z.infer<typeof productChangesSchema>;
