import { problemSchema, type Role } from '@shop/contracts';
import { eq, sql } from 'drizzle-orm';
import { expect } from 'vitest';
import { createApp, type App } from '../src/app.ts';
import { googleClient } from '../src/auth/index.ts';
import type { Database } from '../src/db/index.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { startSession } from '../src/modules/users/index.ts';
import { users } from '../src/modules/users/schema.ts';
import { memoryStorage } from './storage.ts';

export const siteUrl = 'https://shop.example';
export const ownerEmail = 'owner@example.com';

type Services = Parameters<typeof createApp>[0];

export function createTestApp(services: Pick<Services, 'db'> & Partial<Services>) {
    return createApp({
        storage: memoryStorage(),
        google: googleClient('test-client', 'test-secret', siteUrl),
        siteUrl,
        ownerEmail,
        ...services,
    });
}

export async function signInAs(app: App, db: Database, role: Role | 'owner') {
    const email = `${role}@example.com`;
    await db
        .insert(users)
        .values({ email, role: role === 'owner' ? 'main' : role })
        .onConflictDoNothing();
    const [user] = await db.select().from(users).where(eq(users.email, email));
    if (!user) throw new Error(`${email} was not added`);
    const { token } = await startSession(db, user.id);
    return {
        id: user.id,
        request: (path: string, init: RequestInit = {}) => {
            const headers = new Headers(init.headers);
            headers.set('cookie', `session=${token}`);
            if (!headers.has('origin')) headers.set('origin', siteUrl);
            return app.request(path, { ...init, headers });
        },
    };
}

export async function openShop(db: Database) {
    await db.insert(shopSettings).values({
        id: 1,
        name: 'Example',
        language: 'ar',
        adminLanguage: 'ar',
        currency: 'IQD',
        currencyDecimals: 0,
        timeZone: 'Asia/Baghdad',
        whatsapp: '9647700000000',
    });
    await db.execute(sql`select setval('product_ids', 1000)`);
}

export async function sendJson(
    user: Awaited<ReturnType<typeof signInAs>>,
    method: string,
    path: string,
    body?: unknown,
) {
    return user.request(path, {
        method,
        headers: { 'content-type': 'application/json' },
        body: body === undefined ? null : JSON.stringify(body),
    });
}

export async function saved(response: Promise<Response>) {
    const answer = await response;
    expect(answer.status, await answer.clone().text()).toBeLessThan(300);
    return answer;
}

export async function expectProblem(response: Response | Promise<Response>, status: number, code: string) {
    const answer = await response;
    expect(answer.status).toBe(status);
    expect(problemSchema.parse(await answer.json()).code).toBe(code);
}
