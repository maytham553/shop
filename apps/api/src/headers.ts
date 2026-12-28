import { defineMiddleware } from 'hono/handler';

export function securityHeaders(picturesUrl: string) {
    const picturesOrigin = URL.parse(picturesUrl)?.origin;
    const headers = {
        'content-security-policy': [
            "default-src 'self'",
            "script-src 'self' 'wasm-unsafe-eval'",
            "style-src 'self' 'unsafe-inline'",
            ["img-src 'self'", picturesOrigin].filter(Boolean).join(' '),
            "object-src 'none'",
            "base-uri 'none'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ].join('; '),
        'permissions-policy': 'camera=(self), microphone=(), geolocation=()',
        'strict-transport-security': 'max-age=15552000',
        'referrer-policy': 'same-origin',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
        'cross-origin-opener-policy': 'same-origin',
        'cross-origin-resource-policy': 'same-origin',
    };
    return defineMiddleware(async (c, next) => {
        await next();
        for (const [name, value] of Object.entries(headers)) c.header(name, value);
    });
}
