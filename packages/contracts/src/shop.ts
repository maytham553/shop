import { z } from './zod.ts';
import { accentColors, type AccentColor } from './accent.ts';
import { latinDigits } from './digits.ts';
import { languageCodeSchema } from './languages.ts';
import { optionalText } from './texts.ts';

export const maxShopName = 80;
export const maxShopAbout = 60;

export const invoicePapers = ['a4', 'receipt'] as const;

export const whatsappSchema = z
    .string()
    .max(40)
    .transform((typed) =>
        latinDigits(typed)
            .replace(/[\s\p{Cf}().-]/gu, '')
            .replace(/^(\+|00)/, ''),
    )
    .pipe(z.string().regex(/^[1-9]\d{7,14}$/));

export const shopSetupSchema = z.object({
    name: z.string().trim().min(1).max(maxShopName),
    language: languageCodeSchema,
    adminLanguage: languageCodeSchema,
    currency: z.string().regex(/^[A-Z]{3}$/),
    whatsapp: whatsappSchema,
    logo: z
        .string()
        .regex(/^shop\/[\da-f]{12}$/)
        .nullable(),
    timeZone: z.string().max(100),
});

export const shopSettingsSchema = shopSetupSchema.omit({ timeZone: true }).extend({
    about: optionalText(maxShopAbout),
    accent: z.enum(Object.keys(accentColors) as AccentColor[]),
    deliveryFee: z.int().nonnegative(),
    cancelDays: z.int().min(0).max(999),
    invoicePaper: z.enum(invoicePapers),
});

export type InvoicePaper = (typeof invoicePapers)[number];
export type ShopSetup = z.infer<typeof shopSetupSchema>;
export type ShopSettings = z.infer<typeof shopSettingsSchema>;

export interface Shop extends ShopSetup {
    about: string | null;
    currencyDecimals: number;
    accent: AccentColor;
    deliveryFee: number;
    invoicePaper: InvoicePaper;
}

export interface Currency {
    code: string;
    decimals: number;
}
