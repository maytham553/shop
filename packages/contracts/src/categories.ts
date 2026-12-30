import { z } from './zod.ts';
import { idSchema } from './ids.ts';
import { textSchema } from './texts.ts';

export const categoryLevels = 3;
export const maxCategoryName = 60;

const parentIdSchema = idSchema.nullable();

export const newCategorySchema = z.object({
    name: textSchema.min(1).max(maxCategoryName),
    picture: z
        .string()
        .regex(/^categories\/[\da-f]{12}$/)
        .nullable(),
    parentId: parentIdSchema,
});

export const categoryChangesSchema = newCategorySchema.omit({ parentId: true }).extend({
    place: z.object({ parentId: parentIdSchema, after: idSchema.nullable().optional() }).optional(),
});

export const categoryDeletionSchema = z.object({
    products: z
        .string()
        .regex(/^\d{1,9}$/)
        .transform(Number),
});

export type NewCategory = z.infer<typeof newCategorySchema>;
export type CategoryChanges = z.infer<typeof categoryChangesSchema>;
