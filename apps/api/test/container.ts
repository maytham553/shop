import { PostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
    interface ProvidedContext {
        databaseServer: string;
    }
}

export default async function startContainer(project: TestProject) {
    const container = await new PostgreSqlContainer('postgres:18-alpine').start();
    project.provide('databaseServer', container.getConnectionUri());
    return async () => {
        await container.stop();
    };
}
