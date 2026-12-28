import { accountLanguageSchema, idParamSchema, newUserSchema, userRoleSchema } from '@shop/contracts';
import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';
import type { Database } from '../../db/index.ts';
import { addUser, banUser, changeRole, getUser, liftBan, listUsers, setLanguage, signOutUser } from './users.ts';

export function accountRoutes(db: Database) {
    return new Hono()
        .get(
            '/',
            defineHandler((c) => ({ user: c.var.user })),
        )
        .put(
            '/language',
            defineHandler({ json: accountLanguageSchema })(async (c, { json }) => {
                await setLanguage(db, c.var.user.id, json.language);
            }),
        );
}

export function mainUserRoutes(db: Database, ownerEmail: string) {
    return new Hono()
        .get(
            '/',
            defineHandler(() => listUsers(db, ownerEmail)),
        )
        .post(
            '/',
            defineHandler({ json: newUserSchema })(async (_c, { json }) => {
                await addUser(db, json, ownerEmail);
            }),
        )
        .get(
            '/:id',
            defineHandler({ param: idParamSchema })(async (_c, { param }) => ({
                user: await getUser(db, param.id, ownerEmail),
            })),
        )
        .put(
            '/:id/role',
            defineHandler({ param: idParamSchema, json: userRoleSchema })(async (_c, { param, json }) => {
                await changeRole(db, param.id, json.role, ownerEmail);
            }),
        )
        .post(
            '/:id/ban',
            defineHandler({ param: idParamSchema })(async (_c, { param }) => {
                await banUser(db, param.id, ownerEmail);
            }),
        )
        .post(
            '/:id/lift-ban',
            defineHandler({ param: idParamSchema })(async (_c, { param }) => {
                await liftBan(db, param.id, ownerEmail);
            }),
        )
        .post(
            '/:id/sign-out',
            defineHandler({ param: idParamSchema })(async (_c, { param }) => {
                await signOutUser(db, param.id, ownerEmail);
            }),
        );
}
