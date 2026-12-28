export const errorCodes = ['invalid_input', 'unauthenticated', 'not_found', 'unexpected'] as const;

export type ErrorCode = (typeof errorCodes)[number];
