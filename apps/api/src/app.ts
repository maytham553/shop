import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { requireUser } from './auth/index.ts';
import type { Database } from './db/index.ts';
import { AppError, problemResponse } from './errors.ts';
import { publicSettingsRoutes } from './modules/settings/index.ts';

export type App = ReturnType<typeof createApp>;

interface Services {
    db: Database;
}

export function createApp({ db }: Services) {
    const app = new Hono();
    app.use('/api/*', requireUser);
    app.notFound(() => problemResponse('not_found'));
    app.onError((error) => {
        if (error instanceof AppError) return problemResponse(error.code);
        if (error instanceof HTTPException && error.status < 500) {
            return problemResponse(error.status === 404 ? 'not_found' : 'invalid_input');
        }
        console.error(error);
        return problemResponse('unexpected');
    });
    return app.route('/api/public/shop', publicSettingsRoutes(db));
}
