import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { setSessionCookie } from '../src/auth/index.ts';
import { startSession } from '../src/modules/users/index.ts';
import { users } from '../src/modules/users/schema.ts';
import { app, config, db, listen } from '../src/server.ts';

const path = '/api/public/test-sign-in';

app.get(path, async (c) => {
    const people = await db.select().from(users).orderBy(asc(users.id));
    return c.html(people.map(({ id, email }) => `<p><a href="${path}/${String(id)}">${email}</a></p>`).join(''));
});

app.get(`${path}/:id`, async (c) => {
    const id = z.coerce.number().int().parse(c.req.param('id'));
    const [user] = await db.select().from(users).where(eq(users.id, id));
    if (!user) return c.notFound();
    setSessionCookie(c, await startSession(db, user.id), config.SITE_URL);
    return c.redirect('/admin/');
});

listen();
console.info(`Test sign-in: ${config.SITE_URL}${path}`);
