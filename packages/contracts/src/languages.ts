import { z } from 'zod';

export const languageCodeSchema = z.string().regex(/^[a-z]{2,3}$/);

export const accountLanguageSchema = z.object({ language: languageCodeSchema });
