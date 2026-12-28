import { Hono } from 'hono';
import { defineHandler } from 'hono/handler';

export function accountRoutes() {
    return new Hono().get(
        '/',
        defineHandler((c) => ({ user: c.var.user })),
    );
}
