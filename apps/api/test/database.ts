import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { connect, runMigrations } from '../src/db/index.ts';

export async function startDatabase() {
    const container = await new PostgreSqlContainer('postgres:18-alpine').start();
    const db = connect(container.getConnectionUri());
    await runMigrations(db);
    return {
        db,
        async stop() {
            await db.$client.end();
            await container.stop();
        },
    };
}
