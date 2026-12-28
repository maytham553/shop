import { z } from './zod.ts';

export const languageCodeSchema = z.string().regex(/^[a-z]{2,3}$/);

export const accountLanguageSchema = z.object({ language: languageCodeSchema });
