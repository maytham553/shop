export const errorCodes = [
    'invalid_input',
    'unauthenticated',
    'not_found',
    'picture_unreadable',
    'picture_too_large',
    'unexpected',
] as const;

export type ErrorCode = (typeof errorCodes)[number];
