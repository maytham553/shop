import { randomBytes } from 'node:crypto';
import { pictureWidths } from '@shop/contracts';
import sharp from 'sharp';
import { AppError } from '../errors.ts';
import type { Storage } from './storage.ts';

const maxPixels = 60_000_000;
const maxWebpSide = 16_383;

sharp.cache(false);
sharp.concurrency(1);
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({
    operation: ['VipsForeignLoadJpegBuffer', 'VipsForeignLoadPngBuffer', 'VipsForeignLoadWebpBuffer'],
});

let previous: Promise<unknown> = Promise.resolve();

export async function savePicture(storage: Storage, folder: string, file: Buffer) {
    const resizing = previous.then(() => resize(file));
    previous = resizing.catch(() => null);
    const versions = await resizing;

    const path = `${folder}/${randomBytes(6).toString('hex')}`;
    await Promise.all(versions.map(({ width, content }) => storage.upload(`${path}/${String(width)}.webp`, content)));
    return path;
}

export async function drawOnSquare(picture: Buffer) {
    return sharp(picture)
        .resize({ width: 96, height: 96, fit: 'contain', background: '#fff' })
        .flatten({ background: '#fff' })
        .png()
        .toBuffer();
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
