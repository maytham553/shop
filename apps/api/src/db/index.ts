import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

export type Database = ReturnType<typeof connect>;

export function connect(url: string) {
    const db = drizzle({ connection: { connectionString: url } });
    db.$client.on('error', console.error);
    return db;
}

export async function runMigrations(db: Database) {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('./migrations', import.meta.url)) });
}
