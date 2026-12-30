import type { OAuth2Client } from 'google-auth-library';
import { Hono } from 'hono';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { requireUser, signInRoutes, signOutRoutes } from './auth/index.ts';
import type { Database } from './db/index.ts';
import { AppError, problemResponse } from './errors.ts';
import { securityHeaders } from './headers.ts';
import {
    catalogRoutes,
    mainCatalogRoutes,
    mainCategoryRoutes,
    mainServiceRoutes,
    publicCatalogRoutes,
} from './modules/catalog/index.ts';
import { mainExpenseRoutes } from './modules/expenses/index.ts';
import { mainOrderRoutes, orderRoutes } from './modules/orders/index.ts';
import { mainReportRoutes } from './modules/reports/index.ts';
import { mainSettingsRoutes, publicSettingsRoutes } from './modules/settings/index.ts';
import { accountRoutes, mainUserRoutes } from './modules/users/index.ts';
import type { Storage } from './pictures/storage.ts';

export type App = ReturnType<typeof createApp>;

interface Services {
    db: Database;
    storage: Storage;
    google: OAuth2Client;
    siteUrl: string;
    ownerEmail: string;
}

export function createApp({ db, storage, google, siteUrl, ownerEmail }: Services) {
    const app = new Hono();
    app.use(securityHeaders(storage.url));
    app.use('/api/*', csrf({ origin: siteUrl }), requireUser(db, ownerEmail));
    app.notFound(() => problemResponse('not_found'));
    app.onError((error) => {
        if (error instanceof AppError) return problemResponse(error.code);
        if (error instanceof HTTPException && error.status < 500) {
            return problemResponse(error.status === 404 ? 'not_found' : 'invalid_input');
        }
        console.error(error);
        return problemResponse('unexpected');
    });
    return app
        .route('/api/public/shop', publicSettingsRoutes(db, storage))
        .route('/api/main/settings', mainSettingsRoutes(db, storage))
        .route('/api/public/products', publicCatalogRoutes(db))
        .route('/api/products', catalogRoutes(db))
        .route('/api/main/products', mainCatalogRoutes(db, storage))
        .route('/api/main/categories', mainCategoryRoutes(db, storage))
        .route('/api/main/services', mainServiceRoutes(db))
        .route('/api/orders', orderRoutes(db))
        .route('/api/main/orders', mainOrderRoutes(db))
        .route('/api/main/expenses', mainExpenseRoutes(db))
        .route('/api/main/reports', mainReportRoutes(db))
        .route('/api/main/users', mainUserRoutes(db, ownerEmail))
        .route('/api/public/auth', signInRoutes({ db, google, siteUrl, ownerEmail }))
        .route('/api/sign-out', signOutRoutes(db))
        .route('/api/me', accountRoutes(db));
}
