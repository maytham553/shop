import { randomBytes } from 'node:crypto';
import { pictureWidths } from '@shop/contracts';
import sharp from 'sharp';
import { AppError } from '../errors.ts';
import { createQueue } from '../queue.ts';
import type { Storage } from './storage.ts';

const maxPixels = 60_000_000;
const maxWebpSide = 16_383;

sharp.cache(false);
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
    operation: ['VipsForeignLoadJpegBuffer', 'VipsForeignLoadPngBuffer', 'VipsForeignLoadWebpBuffer'],
});

const inTurn = createQueue(1);

export async function savePicture(storage: Storage, folder: string, file: Buffer) {
    const versions = await inTurn(() => resize(file));
    const path = `${folder}/${randomBytes(6).toString('hex')}`;
    await Promise.all(versions.map(({ width, content }) => storage.upload(`${path}/${String(width)}.webp`, content)));
    return path;
}

async function resize(file: Buffer) {
    if (file.length === 0) refuseUnreadable();
    const { width, height } = await sharp(file).metadata().catch(refuseUnreadable);
    if (width * height > maxPixels || Math.max(width, height) > maxWebpSide) throw new AppError('picture_too_large');

    const versions = [];
    for (const width of pictureWidths) {
        const content = await sharp(file, { failOn: 'error' })
            .autoOrient()
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: 80 })
            .toBuffer()
            .catch(refuseUnreadable);
        versions.push({ width, content });
    }
    return versions;
}

function refuseUnreadable(): never {
    throw new AppError('picture_unreadable');
}
