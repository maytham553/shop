import { createHash, randomBytes } from 'node:crypto';
import type { SignedInUser } from '@shop/contracts';
import { and, eq, inArray, isNull, lt, or } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { sessions, users } from './schema.ts';

const sessionDays = 30;

export interface GoogleAccount {
    googleId: string;
    email: string;
    name: string | null;
}

export type Session = Awaited<ReturnType<typeof startSession>>;

function hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
}

function checkAccess(user: typeof users.$inferSelect | undefined, ownerEmail: string): SignedInUser {
    const isOwner = user?.email === ownerEmail;
    if (!user || (user.bannedAt && !isOwner)) throw new AppError('account_not_found');
    return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: isOwner ? 'main' : user.role,
        isOwner,
        language: user.language,
    };
}

async function findOrLinkUser(db: Database, { googleId, email, name }: GoogleAccount, ownerEmail: string) {
    const [known] = await db.select().from(users).where(eq(users.googleId, googleId));
    if (known) return known;
    if (email === ownerEmail) await db.insert(users).values({ email, role: 'main' }).onConflictDoNothing();
    const [linked] = await db
        .update(users)
        .set({ googleId, name })
        .where(and(eq(users.email, email), or(isNull(users.googleId), eq(users.googleId, googleId))))
        .returning();
    return linked;
}

export async function signIn(db: Database, account: GoogleAccount, ownerEmail: string) {
    const user = checkAccess(await findOrLinkUser(db, account, ownerEmail), ownerEmail);
    return startSession(db, user.id);
}

export async function startSession(db: Database, userId: number) {
    const now = new Date();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + sessionDays * 24 * 60 * 60 * 1000);
    await db.delete(sessions).where(lt(sessions.expiresAt, now));
    await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
    return { token, expiresAt };
}

export async function findSignedInUser(db: Database, token: string, ownerEmail: string) {
    const [found] = await db
        .select()
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .where(eq(sessions.tokenHash, hashToken(token)));
    if (!found || found.sessions.expiresAt <= new Date()) throw new AppError('unauthenticated');
    return checkAccess(found.users, ownerEmail);
}

export async function userNames(db: Database, ids: number[]) {
    const found = await db.select().from(users).where(inArray(users.id, ids));
    return new Map(found.map(({ id, name, email }) => [id, name ?? email]));
}

export async function setLanguage(db: Database, userId: number, language: string) {
    await db.update(users).set({ language }).where(eq(users.id, userId));
}

export async function endSession(db: Database, token: string) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

export async function endAllSessions(db: Database, userId: number) {
    await db.delete(sessions).where(eq(sessions.userId, userId));
}
