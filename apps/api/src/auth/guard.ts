import type { SignedInUser } from '@shop/contracts';
import { defineMiddleware } from 'hono/handler';
import type { Database } from '../db/index.ts';
import { AppError } from '../errors.ts';
import { findSignedInUser } from '../modules/users/index.ts';
import { readSessionToken } from './session-cookie.ts';

declare module 'hono' {
    interface ContextVariableMap {
        user: SignedInUser;
    }
}

export function requireUser(db: Database, ownerEmail: string) {
    return defineMiddleware(async (c, next) => {
        const path = `${c.req.path}/`;
        if (!path.startsWith('/api/public/')) {
            const user = await findSignedInUser(db, readSessionToken(c), ownerEmail);
            if (path.startsWith('/api/main/') && user.role !== 'main') throw new AppError('not_found');
            c.set('user', user);
        }
        await next();
    });
}
