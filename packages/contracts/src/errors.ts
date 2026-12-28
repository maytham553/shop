import { z } from 'zod';
import { errorCodes } from './error-codes.ts';

export const problemSchema = z.object({
    title: z.string(),
    status: z.number().int(),
    code: z.enum(errorCodes),
});

export type Problem = z.infer<typeof problemSchema>;
