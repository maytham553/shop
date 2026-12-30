import { plainCode, readLabelLink, type ProductKind } from '@shop/contracts';
import { and, eq, isNull, ne, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { cutPage, listed, listVariants, rowsToCut } from './catalog.ts';
import { colors, products, variants } from './schema.ts';

export interface FoundProduct {
    id: number;
    name: string;
    price: number | null;
    picture: string;
    kind: ProductKind;
    variant?: { id: number; label: string };
}

interface FoundPage {
    products: FoundProduct[];
    next: number | null;
}

export async function findProducts(
    db: Database,
    typed: string,
    before?: number,
    filter?: SQL,
    shop?: SQL,
): Promise<FoundPage> {
    const scanned = await findScanned(db, typed, filter);
    const { page, next } = cutPage(
        await findNamed(db, typed, before, and(filter, scanned && ne(products.id, scanned.id)), shop),
    );
    return { products: scanned && before === undefined ? [scanned, ...page] : page, next };
}

async function findScanned(db: Database, typed: string, filter?: SQL) {
    const label = readLabelLink(typed);
    const [found] = await db
        .select({ ...listed(db), variantId: variants.id })
        .from(variants)
        .innerJoin(colors, eq(colors.id, variants.colorId))
        .innerJoin(products, eq(products.id, colors.productId))
        .where(
            and(
                isNull(variants.deletedAt),
                filter,
                label
                    ? and(eq(products.id, label.productId), eq(variants.id, label.variantId))
                    : eq(variants.barcode, plainCode(typed)),
            ),
        );
    if (!found) return undefined;
    const { variantId, ...product } = found;
    const known = await listVariants(db, product.id);
    const variant = known.find(({ id }) => id === variantId);
    return variant && { ...product, picture: variant.picture, variant: { id: variant.id, label: variant.label } };
}

async function findNamed(db: Database, typed: string, before?: number, wanted?: SQL, shop?: SQL) {
    const words = await simpleWords(db, typed);
    if (words.length === 0) return [];
    return db.transaction(async (tx) => {
        await tx.execute(sql`set local pg_trgm.strict_word_similarity_threshold = 0.6`);
        const first = before === undefined ? and(isNull(products.deletedAt), shop) : eq(products.id, before);
        const [exact] = await tx
            .select({ id: products.id })
            .from(products)
            .where(and(first, ...words.map(matches)))
            .limit(1);
        const match = exact ? matches : (word: string) => or(matches(word), mayMean(word));
        const place = placeOf(words);
        return tx
            .select(listed(tx))
            .from(products)
            .where(
                and(
                    isNull(products.deletedAt),
                    ...words.map(match),
                    wanted,
                    before === undefined
                        ? undefined
                        : sql`(${place}) < (select ${place} from ${products} where ${products.id} = ${before})`,
                ),
            )
            .orderBy(sql`(${place}) desc`)
            .limit(rowsToCut);
    });
}

async function simpleWords(db: Database, typed: string) {
    const { rows } = await db.execute<{ simple: string }>(sql`select simple_text(${typed}) as simple`);
    return [...new Set(rows[0]?.simple.split(' ').filter(Boolean))];
}

function placeOf(words: string[]) {
    return sql`${and(...words.map(contains))},
        strict_word_similarity(${words.join(' ')}, ${products.searchText}),
        -strpos(${products.searchText}, ${words[0]}),
        ${products.id}`;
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
