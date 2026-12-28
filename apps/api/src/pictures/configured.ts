import type { readConfig } from '../config.ts';
import { localStorage } from './local.ts';
import { s3Storage } from './s3.ts';

export function configuredStorage(config: ReturnType<typeof readConfig>) {
    return 'PICTURES_FOLDER' in config ? localStorage(config.PICTURES_FOLDER) : s3Storage(config);
}
