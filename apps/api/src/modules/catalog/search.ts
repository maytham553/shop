import { pageSize, plainCode } from '@shop/contracts';
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { listed, listVariants } from './catalog.ts';
import { colors, products, variants } from './schema.ts';

const nearlySame = 0.6;
const oneMistake = 0.25;

// A reader types through the computer's keyboard: in Arabic "?v=" becomes "؟ر=" on Windows and "؟د=" on a Mac.
const labelLink = /(\d{1,9})[?؟]\p{L}=(\d{1,9})$/u;

interface FoundProduct {
    id: number;
    name: string;
    price: number;
    picture: string;
    variant?: { id: number; label: string };
}

export async function findProducts(db: Database, typed: string): Promise<FoundProduct[]> {
    const scanned = await findScanned(db, typed);
    const named = await findNamed(db, typed);
    return [...scanned, ...named.filter(({ id }) => scanned.every((product) => product.id !== id))];
}

async function findScanned(db: Database, typed: string) {
    const code = plainCode(typed);
    const link = labelLink.exec(code);
    const [found] = await db
        .select({ ...listed(db), variantId: variants.id })
        .from(variants)
        .innerJoin(colors, eq(colors.id, variants.colorId))
        .innerJoin(products, eq(products.id, colors.productId))
        .where(
            and(
                isNull(variants.deletedAt),
                link
                    ? and(eq(products.id, Number(link[1])), eq(variants.id, Number(link[2])))
                    : eq(variants.barcode, code),
            ),
        );
    if (!found) return [];
    const { variantId, ...product } = found;
    const known = await listVariants(db, product.id);
    return known
        .filter(({ id }) => id === variantId)
        .map(({ id, label, picture }) => ({ ...product, picture, variant: { id, label } }));
}

async function findNamed(db: Database, typed: string) {
    const words = await simpleWords(db, typed);
    if (words.length === 0) return [];
    return db.transaction(async (tx) => {
        const found = await findWords(tx, words, nearlySame);
        return found.length > 0 ? found : findWords(tx, words, oneMistake);
    });
}

async function simpleWords(db: Database, typed: string) {
    const { rows } = await db.execute<{ simple: string }>(sql`select simple_text(${typed}) as simple`);
    return (rows[0]?.simple ?? '').split(' ').filter(Boolean);
}

async function findWords(tx: Database, words: string[], likeness: number) {
    await tx.execute(sql`select set_config('pg_trgm.strict_word_similarity_threshold', ${String(likeness)}, true)`);
    return tx
        .select(listed(tx))
        .from(products)
        .where(and(isNull(products.deletedAt), ...words.map((word) => or(contains(word), isLike(word)))))
        .orderBy(
            desc(sql`${and(...words.map(contains))}`),
            desc(sql`strict_word_similarity(${words.join(' ')}, ${products.searchText})`),
            sql`strpos(${products.searchText}, ${words[0]})`,
            desc(products.id),
        )
        .limit(pageSize);
}

function contains(word: string) {
    const pattern = word.length <= 2 ? `% ${word}%` : `%${word}%`;
    return sql`${products.searchText} like ${pattern}`;
}

function isLike(word: string) {
    const isNumber = /^\d/.test(word);
    return isNumber ? undefined : sql`${word} <<% ${products.searchText}`;
}
