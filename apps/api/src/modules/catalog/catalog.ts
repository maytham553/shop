import { sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { savePicture } from '../../pictures/pictures.ts';
import type { Storage } from '../../pictures/storage.ts';
import { productIds } from './schema.ts';

export async function addPicture(db: Database, storage: Storage, file: Buffer, productId?: number) {
    const id = productId ?? (await reserveProductId(db));
    return { productId: id, picture: await savePicture(storage, `products/${String(id)}`, file) };
}

async function reserveProductId(db: Database) {
    const { rows } = await db.execute<{ id: string }>(sql`select nextval(${productIds.seqName}) as id`);
    return Number(rows[0]?.id);
}
