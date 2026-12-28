import { AwsClient } from 'aws4fetch';
import type { Storage } from './storage.ts';

interface S3Settings {
    S3_ENDPOINT: string;
    S3_BUCKET: string;
    S3_REGION: string;
    S3_ACCESS_KEY_ID: string;
    S3_SECRET_ACCESS_KEY: string;
    PICTURES_URL: string;
}

export function s3Storage(settings: S3Settings): Storage {
    const client = new AwsClient({
        accessKeyId: settings.S3_ACCESS_KEY_ID,
        secretAccessKey: settings.S3_SECRET_ACCESS_KEY,
        region: settings.S3_REGION,
        service: 's3',
        retries: 3,
    });
    return {
        url: settings.PICTURES_URL,
        async upload(path, content) {
            const response = await client.fetch(`${settings.S3_ENDPOINT}/${settings.S3_BUCKET}/${path}`, {
                method: 'PUT',
                body: content,
                headers: {
                    'content-type': 'image/webp',
                    'cache-control': 'public, max-age=31536000, immutable',
                },
                signal: AbortSignal.timeout(60_000),
            });
            if (!response.ok) {
                throw new Error(`Picture storage answered ${String(response.status)}: ${await response.text()}`);
            }
        },
        async read(path) {
            const response = await client.fetch(`${settings.S3_ENDPOINT}/${settings.S3_BUCKET}/${path}`, {
                signal: AbortSignal.timeout(10_000),
            });
            if (!response.ok) throw new Error(`Picture storage answered ${String(response.status)}`);
            return Buffer.from(await response.arrayBuffer());
        },
    };
}
