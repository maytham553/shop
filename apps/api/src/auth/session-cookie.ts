import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Session } from '../modules/users/index.ts';

const name = 'session';

export function cookieOptions(siteUrl: string) {
    return { httpOnly: true, sameSite: 'Lax', secure: siteUrl.startsWith('https:') } as const;
}

export function readSessionToken(c: Context) {
    return getCookie(c, name) ?? '';
}

export function setSessionCookie(c: Context, { token, expiresAt }: Session, siteUrl: string) {
    setCookie(c, name, token, { ...cookieOptions(siteUrl), expires: expiresAt });
}

export function deleteSessionCookie(c: Context) {
    deleteCookie(c, name);
}
