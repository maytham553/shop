import { pageSize, plainCode } from '@shop/contracts';
import { and, desc, eq, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { listed, listVariants } from './catalog.ts';
import { colors, products, variants } from './schema.ts';

// A reader types through the computer's keyboard: in Arabic "?v=" becomes "؟ر=" on Windows and "؟د=" on a Mac.
const labelLink = /(\d{1,9})[?؟]\p{L}=(\d{1,9})$/u;

export interface FoundProduct {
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
        await tx.execute(sql`set local pg_trgm.strict_word_similarity_threshold = 0.6`);
        const found = await findWords(tx, words, matches);
        return found.length > 0 ? found : findWords(tx, words, (word) => or(matches(word), mayMean(word)));
    });
}

async function simpleWords(db: Database, typed: string) {
    const { rows } = await db.execute<{ simple: string }>(sql`select simple_text(${typed}) as simple`);
    return [...new Set(rows[0]?.simple.split(' ').filter(Boolean))];
}

async function findWords(db: Database, words: string[], match: (word: string) => SQL | undefined) {
    return db
        .select(listed(db))
        .from(products)
        .where(and(isNull(products.deletedAt), ...words.map(match)))
        .orderBy(
            desc(sql`${and(...words.map(contains))}`),
            desc(sql`strict_word_similarity(${words.join(' ')}, ${products.searchText})`),
            sql`strpos(${products.searchText}, ${words[0]})`,
            desc(products.id),
        )
        .limit(pageSize);
}

function isNumber(word: string) {
    return /^\d/.test(word);
}

function hasText(text: string) {
    const pattern = `%${text}%`;
    return sql`${products.searchText} like ${pattern}`;
}

function readings(word: string) {
    const bare = /^(?:ال|لل)(..+)$/.exec(word)?.[1];
    const read = bare ? [word, bare] : [word];
    return [...read, ...read.filter((form) => /^...+ات$/.test(form)).map((form) => form.replace(/ات$/, 'ه'))];
}

function contains(word: string) {
    if (word.length <= 2) return or(hasText(` ${word}`), hasText(` ال${word}`));
    return or(hasText(word), ...readings(word).map((form) => hasText(` ${form}`)));
}

function matches(word: string) {
    if (isNumber(word)) return contains(word);
    return or(contains(word), ...readings(word).map(isLike));
}

function isLike(word: string) {
    return sql`${word} <<% ${products.searchText}`;
}

function mayMean(word: string) {
    const unfinished = /^ا(?:ل(.?))?$/.exec(word);
    if (unfinished) return hasText(` ${unfinished[1] ?? ''}`);
    return or(...readings(word).map(isMistyped));
}

function isMistyped(word: string) {
    if (isNumber(word) || word.length < 4) return undefined;
    const splitAnywhere = ` ${word.replace(/(?<=.)(?=.)/gu, ' ?')}`;
    const wrongLetters = word.length < 8 ? 1 : 2;
    const swapped = Array.from(
        word.slice(1),
        (letter, at) => word.slice(0, at) + letter + word.charAt(at) + word.slice(at + 2),
    );
    return sql`(${products.searchText} ~ ${splitAnywhere} or exists (
        select from unnest(string_to_array(${products.searchText}, ' ')) saved
        where saved in ${swapped} or levenshtein_less_equal(left(saved, 255), ${word.slice(0, 255)}, ${wrongLetters}) <= ${wrongLetters}
    ))`;
}
