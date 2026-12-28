import { z } from './zod.ts';

export const textSchema = z
    .string()
    .trim()
    .refine((text) => !text.includes('\0'));

export function optionalText(max: number) {
    return textSchema.max(max).transform((text) => text || null);
}
