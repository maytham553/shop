import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { inject } from 'vitest';
import { connect, runMigrations } from '../src/db/index.ts';

export async function startDatabase() {
    const url = new URL(inject('databaseServer'));
    const name = `test_${randomUUID()}`;
    const server = connect(url.href);
    await server.execute(sql`create database ${sql.identifier(name)}`);
    await server.$client.end();

    url.pathname = name;
    const db = connect(url.href);
    await runMigrations(db);
    return { db, stop: () => db.$client.end() };
}
