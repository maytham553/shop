export function databaseProblem(error: unknown) {
    return ((error as Error).cause ?? {}) as { constraint?: string; code?: string };
}
