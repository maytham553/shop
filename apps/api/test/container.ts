import { PostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
    interface ProvidedContext {
        databaseServer: string;
    }
}

export default async function startContainer(project: TestProject) {
    // When autovacuum meets a table with few rows, the open connections keep a plan that is very slow after a test adds many.
    const container = await new PostgreSqlContainer('postgres:18-alpine')
        .withCommand(['postgres', '-c', 'autovacuum=off'])
        .start();
    project.provide('databaseServer', container.getConnectionUri());
    return async () => {
        await container.stop();
    };
}
