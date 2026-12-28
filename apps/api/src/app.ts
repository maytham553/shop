import type { OAuth2Client } from 'google-auth-library';
import { Hono } from 'hono';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { requireUser, signInRoutes, signOutRoutes } from './auth/index.ts';
import type { Database } from './db/index.ts';
import { AppError, problemResponse } from './errors.ts';
import { securityHeaders } from './headers.ts';
import { limitRequests } from './limits.ts';
import { catalogRoutes, mainCatalogRoutes, publicCatalogRoutes } from './modules/catalog/index.ts';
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
    addressHeader?: string | undefined;
}

export function createApp({ db, storage, google, siteUrl, ownerEmail, addressHeader }: Services) {
    const app = new Hono();
    app.use(securityHeaders(storage.url), limitRequests(addressHeader));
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
        .route('/api/public/shop', publicSettingsRoutes(db, storage.url))
        .route('/api/main/settings', mainSettingsRoutes(db, storage))
        .route('/api/public/products', publicCatalogRoutes(db))
        .route('/api/products', catalogRoutes(db))
        .route('/api/main/products', mainCatalogRoutes(db, storage))
        .route('/api/orders', orderRoutes(db))
        .route('/api/main/orders', mainOrderRoutes(db))
        .route('/api/main/reports', mainReportRoutes(db))
        .route('/api/main/users', mainUserRoutes(db, ownerEmail))
        .route('/api/public/auth', signInRoutes({ db, google, siteUrl, ownerEmail }))
        .route('/api/sign-out', signOutRoutes(db))
        .route('/api/me', accountRoutes(db));
}
