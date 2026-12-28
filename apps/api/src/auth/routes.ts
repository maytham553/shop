import { randomBytes } from 'node:crypto';
import type { ErrorCode } from '@shop/contracts';
import type { OAuth2Client } from 'google-auth-library';
import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { defineHandler } from 'hono/handler';
import { z } from 'zod';
import type { Database } from '../db/index.ts';
import { AppError } from '../errors.ts';
import { endAllSessions, endSession, signIn } from '../modules/users/index.ts';
import { readGoogleAccount } from './google.ts';
import { cookieOptions, deleteSessionCookie, readSessionToken, setSessionCookie } from './session-cookie.ts';

const requestCookie = 'sign_in_request';

interface SignInServices {
    db: Database;
    google: OAuth2Client;
    siteUrl: string;
    ownerEmail: string;
}

function adminAddress(address: string, siteUrl: string) {
    const url = URL.parse(address, siteUrl);
    return url?.origin === siteUrl && url.pathname.startsWith('/admin/') ? url.pathname + url.search : '/admin/';
}

function errorCode(error: unknown): ErrorCode {
    if (error instanceof AppError) return error.code;
    console.error(error);
    return 'unexpected';
}

export function signInRoutes({ db, google, siteUrl, ownerEmail }: SignInServices) {
    return new Hono()
        .get(
            '/google',
            defineHandler({ query: z.object({ to: z.string().max(2000).default('/admin/') }) })((c, { query }) => {
                const state = randomBytes(32).toString('base64url');
                const request = new URLSearchParams({ state, to: query.to }).toString();
                setCookie(c, requestCookie, request, { ...cookieOptions(siteUrl), maxAge: 10 * 60 });
                return c.redirect(
                    google.generateAuthUrl({ scope: ['openid', 'email', 'profile'], state, prompt: 'select_account' }),
                );
            }),
        )
        .get(
            '/google/callback',
            defineHandler({
                query: z.object({
                    code: z.string().optional(),
                    state: z.string().optional(),
                    error: z.string().optional(),
                }),
            })(async (c, { query }) => {
                const request = new URLSearchParams(deleteCookie(c, requestCookie));
                const state = request.get('state');
                const to = adminAddress(request.get('to') ?? '', siteUrl);

                const askAgain = (error?: ErrorCode) =>
                    c.redirect(`/admin/sign-in?${new URLSearchParams({ to, ...(error && { error }) }).toString()}`);
                if (query.error === 'access_denied') return askAgain();
                if (!query.code || !state || query.state !== state) return askAgain('unexpected');
                try {
                    const account = await readGoogleAccount(google, query.code);
                    setSessionCookie(c, await signIn(db, account, ownerEmail), siteUrl);
                    return c.redirect(to);
                } catch (error) {
                    return askAgain(errorCode(error));
                }
            }),
        );
}

export function signOutRoutes(db: Database) {
    return new Hono()
        .post(
            '/',
            defineHandler(async (c) => {
                await endSession(db, readSessionToken(c));
                deleteSessionCookie(c);
            }),
        )
        .post(
            '/all',
            defineHandler(async (c) => {
                await endAllSessions(db, c.var.user.id);
                deleteSessionCookie(c);
            }),
        );
}
