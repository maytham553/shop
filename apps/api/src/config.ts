import { z } from 'zod';

const address = z.url({ protocol: /^https?$/ }).regex(/[^/]$/, 'Must not end with /');

const siteUrl = z
    .url({ protocol: /^https?$/ })
    .transform((address) => new URL(address))
    .refine(({ protocol, hostname }) => protocol === 'https:' || hostname === 'localhost', 'Must start with https://')
    .transform(({ origin }) => origin);

const commonSchema = z.object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    PORT: z.coerce.number().int().positive().default(3000),
    SITE_URL: siteUrl,
    OWNER_EMAIL: z.email().toLowerCase(),
    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    ADDRESS_HEADER: z.string().optional(),
});

const localPicturesSchema = commonSchema.extend({ PICTURES_FOLDER: z.string() });

const s3PicturesSchema = commonSchema.extend({
    PICTURES_URL: address,
    S3_ENDPOINT: address,
    S3_REGION: z.string().min(1).default('auto'),
    S3_BUCKET: z.string().min(1),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
});

export function readConfig(env: NodeJS.ProcessEnv) {
    const result = (env.PICTURES_FOLDER ? localPicturesSchema : s3PicturesSchema).safeParse(env);
    if (!result.success) throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
    return result.data;
}
