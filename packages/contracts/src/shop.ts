import { z } from 'zod';

export const languageCodeSchema = z.string().regex(/^[a-z]{2,3}$/);

export const shopSchema = z.object({
    name: z.string().min(1).max(80),
    language: languageCodeSchema,
    currency: z.string().regex(/^[A-Z]{3}$/),
    whatsapp: z.string().regex(/^\d{8,15}$/),
});

export type Shop = z.infer<typeof shopSchema>;
