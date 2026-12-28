import { z } from 'zod';

export const errorCodes = [
    'invalid_input',
    'unauthenticated',
    'not_found',
    'picture_unreadable',
    'picture_too_large',
    'unexpected',
] as const;

export type ErrorCode = (typeof errorCodes)[number];

export const problemSchema = z.object({
    title: z.string(),
    status: z.number().int(),
    code: z.enum(errorCodes),
});

export type Problem = z.infer<typeof problemSchema>;
