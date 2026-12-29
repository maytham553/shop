import type { ErrorCode, Problem } from '@shop/contracts';

const statuses = {
    invalid_input: 400,
    unauthenticated: 401,
    account_not_found: 401,
    not_found: 404,
    picture_unreadable: 400,
    picture_too_large: 413,
    already_set_up: 409,
    currency_locked: 409,
    currency_changed: 409,
    product_exists: 409,
    product_changed: 409,
    category_exists: 409,
    category_changed: 409,
    barcode_used: 409,
    pieces_hidden: 409,
    stock_exists: 409,
    count_changed: 409,
    stock_in_needed: 409,
    not_enough_stock: 409,
    product_deleted: 409,
    price_changed: 409,
    order_changed: 409,
    step_refused: 409,
    user_exists: 409,
    unexpected: 500,
} as const satisfies Record<ErrorCode, number>;

export class AppError extends Error {
    readonly code: ErrorCode;

    constructor(code: ErrorCode) {
        super(code);
        this.code = code;
    }
}

export function problemResponse(code: ErrorCode) {
    const status = statuses[code];
    const problem: Problem = { title: code, status, code };
    return new Response(JSON.stringify(problem), {
        status,
        headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' },
    });
}
