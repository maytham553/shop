import { z } from 'zod';

const configSchema = z.object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    PORT: z.coerce.number().int().positive().default(3000),
});

export function readConfig(env: NodeJS.ProcessEnv) {
    const result = configSchema.safeParse(env);
    if (!result.success) throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
    return result.data;
}
