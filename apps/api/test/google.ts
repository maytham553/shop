import { createSign, generateKeyPairSync, type KeyObject } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import { vi } from 'vitest';
import { googleClient } from '../src/auth/index.ts';

const clientId = 'test-client';
const google = generateKeyPairSync('rsa', { modulusLength: 2048 });
export const strangerKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;

function encode(value: object) {
    return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function signToken(claims: object, key: KeyObject) {
    const now = Math.floor(Date.now() / 1000);
    const account = { sub: 'google-1', email: 'sales@example.com', email_verified: true, name: 'Ali' };
    const token = { iss: 'https://accounts.google.com', aud: clientId, iat: now, exp: now + 3600 };
    const content = `${encode({ alg: 'RS256', kid: 'test' })}.${encode({ ...token, ...account, ...claims })}`;
    return `${content}.${createSign('RSA-SHA256').update(content).sign(key, 'base64url')}`;
}

export function fakeGoogle(siteUrl: string) {
    const client = googleClient(clientId, 'test-secret', siteUrl);
    const tokens = new Map<string, string>();
    let silent = false;
    const answer = vi.fn<typeof fetch>(async (input, init) => {
        if (silent) {
            while (!init?.signal?.aborted) await setTimeout(1);
            throw init.signal.reason;
        }
        const address = input instanceof Request ? input.url : input.toString();
        if (address.includes('/certs')) {
            return Response.json({ test: google.publicKey.export({ type: 'spki', format: 'pem' }) });
        }
        const code = new URLSearchParams(await new Response(init?.body).text()).get('code') ?? '';
        const token = tokens.get(code);
        return token ? Response.json({ id_token: token }) : Response.json({ error: 'invalid_grant' }, { status: 400 });
    });
    client.transporter.defaults.fetchImplementation = answer;
    return {
        client,
        answer,
        goSilent: (value: boolean) => {
            silent = value;
        },
        codeFor: (claims: object, key = google.privateKey) => {
            const code = `code-${String(tokens.size)}`;
            tokens.set(code, signToken(claims, key));
            return code;
        },
    };
}
