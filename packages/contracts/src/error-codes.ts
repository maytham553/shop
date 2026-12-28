export const errorCodes = [
    'invalid_input',
    'unauthenticated',
    'account_not_found',
    'not_found',
    'picture_unreadable',
    'picture_too_large',
    'already_set_up',
    'currency_locked',
    'currency_changed',
    'product_exists',
    'product_changed',
    'barcode_used',
    'pieces_hidden',
    'stock_exists',
    'count_changed',
    'stock_in_needed',
    'not_enough_stock',
    'user_exists',
    'unexpected',
] as const;

export type ErrorCode = (typeof errorCodes)[number];
