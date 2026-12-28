import { fileURLToPath } from 'node:url';
import { drizzle, type NodePgQueryResultHKT } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { PgDatabase } from 'drizzle-orm/pg-core';

export type Database = PgDatabase<NodePgQueryResultHKT>;

export function connect(url: string) {
    const db = drizzle({ connection: { connectionString: url } });
    db.$client.on('error', console.error);
    return db;
}

export async function runMigrations(db: ReturnType<typeof connect>) {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('./migrations', import.meta.url)) });
}
