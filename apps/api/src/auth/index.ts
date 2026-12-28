import { defineMiddleware } from 'hono/handler';
import { problemResponse } from '../errors.ts';

const publicPrefix = '/api/public/';

export const requireUser = defineMiddleware(async (c, next) => {
    if (c.req.path.startsWith(publicPrefix)) {
        await next();
        return;
    }
    return problemResponse('unauthenticated');
});
