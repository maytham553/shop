import type { App } from '@shop/api/app';
import { errorCodes, type ErrorCode, type Problem } from '@shop/contracts';
import { hc } from 'hono/client';
import type { Translate } from './locale.ts';

export class ApiError extends Error {
    readonly code: ErrorCode;

    constructor(code: ErrorCode) {
        super(code);
        this.code = code;
    }
}

function openSignIn(code: ErrorCode) {
    const query = new URLSearchParams({ to: location.pathname + location.search });
    if (code === 'account_not_found') query.set('error', code);
    location.replace(`/admin/sign-in?${query.toString()}`);
    return new Promise<never>(() => undefined);
}

async function fetchOrThrow(input: RequestInfo | URL, init?: RequestInit) {
    const response = await fetch(input, init);
    if (response.ok) return response;
    const problem = (await response.json().catch(() => null)) as Partial<Problem> | null;
    const code = errorCodes.find((known) => known === problem?.code) ?? 'unexpected';
    if (response.status === 401) return openSignIn(code);
    throw new ApiError(code);
}

export const api = hc<App>('/', { fetch: fetchOrThrow });

export function errorText(error: unknown, translate: Translate) {
    return translate(error instanceof ApiError ? `error.${error.code}` : 'error.unexpected');
}
