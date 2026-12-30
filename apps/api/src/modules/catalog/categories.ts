import { categoryLevels, type CategoryChanges, type NewCategory } from '@shop/contracts';
import { and, asc, count, eq, isNull, max, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { databaseProblem } from '../../db/problem.ts';
import { AppError } from '../../errors.ts';
import { isPublic } from './filters.ts';
import { categories, products } from './schema.ts';

interface Placed {
    id: number;
    parentId: number | null;
}

const inOrder = [asc(categories.position), asc(categories.id)];

export async function listCategories(db: Database, counted?: SQL) {
    const linked = db
        .select({ categoryId: products.categoryId, products: count().as('products') })
        .from(products)
        .where(and(isNull(products.deletedAt), counted))
        .groupBy(products.categoryId)
        .as('linked');
    return db
        .select({
            id: categories.id,
            name: categories.name,
            parentId: categories.parentId,
            picture: categories.picture,
            products: sql<number>`coalesce(${linked.products}, 0)`.mapWith(Number),
        })
        .from(categories)
        .leftJoin(linked, eq(linked.categoryId, categories.id))
        .orderBy(...inOrder);
}

function pathTo<T extends Placed>(all: T[], id: number | null): T[] {
    const category = all.find((known) => known.id === id);
    return category ? [...pathTo(all, category.parentId), category] : [];
}

function levelsFrom(all: Placed[], id: number): number {
    const inside = all.filter(({ parentId }) => parentId === id);
    return 1 + Math.max(0, ...inside.map((category) => levelsFrom(all, category.id)));
}

export async function listShownCategories(db: Database) {
    const all = await listCategories(db, isPublic);
    const withProducts = all.filter((category) => category.products > 0);
    const shown = new Set(withProducts.flatMap(({ id }) => pathTo(all, id)));
    return all.filter((category) => shown.has(category));
}

export async function readCategoryRow(db: Database, openId: number | undefined) {
    const shown = await listShownCategories(db);
    const path = pathTo(shown, openId ?? null);
    const open = path.at(-1);
    if (openId !== undefined && !open) throw new AppError('not_found');
    const hasInside = open && shown.some(({ parentId }) => parentId === open.id);
    const above = hasInside ? path : path.slice(0, -1);
    const row = shown.filter(({ parentId }) => parentId === (above.at(-1)?.id ?? null));
    return { above: above.map(tile), row: row.map(tile) };
}

function tile({ id, name, picture }: { id: number; name: string; picture: string | null }) {
    return { id, name, picture };
}

async function changeTree<T>(db: Database, work: (tx: Database) => Promise<T>) {
    try {
        return await db.transaction(async (tx) => {
            await tx.execute(sql`lock table ${categories} in share row exclusive mode`);
            return work(tx);
        });
    } catch (error) {
        if (databaseProblem(error).constraint === 'categories_name_in_place') throw new AppError('category_exists');
        throw error;
    }
}

function checkPlace(all: Placed[], parentId: number | null, id?: number) {
    const path = pathTo(all, parentId);
    const levels = id === undefined ? 1 : levelsFrom(all, id);
    const isMissing = parentId !== null && path.length === 0;
    const isInsideItself = path.some((category) => category.id === id);
    if (isMissing || isInsideItself || path.length + levels > categoryLevels) throw new AppError('category_changed');
}

export async function addCategory(db: Database, category: NewCategory) {
    return changeTree(db, async (tx) => {
        checkPlace(await tx.select().from(categories), category.parentId);
        const [last] = await tx.select({ position: max(categories.position) }).from(categories);
        const [added] = await tx
            .insert(categories)
            .values({ ...category, position: (last?.position ?? 0) + 1 })
            .returning({ id: categories.id });
        return added;
    });
}

function orderAfterMove(all: Placed[], id: number, { parentId, after }: NonNullable<CategoryChanges['place']>) {
    checkPlace(all, parentId, id);
    const ids = all
        .filter((category) => category.parentId === parentId && category.id !== id)
        .map((category) => category.id);
    if (after && !ids.includes(after)) throw new AppError('category_changed');
    const index = after === undefined ? ids.length : ids.indexOf(after ?? 0) + 1;
    return ids.toSpliced(index, 0, id);
}

export async function changeCategory(db: Database, id: number, { place, ...details }: CategoryChanges) {
    await changeTree(db, async (tx) => {
        const all = await tx
            .select()
            .from(categories)
            .orderBy(...inOrder);
        if (!all.some((category) => category.id === id)) throw new AppError('not_found');
        const order = place ? orderAfterMove(all, id, place) : [];

        await tx
            .update(categories)
            .set({ ...details, parentId: place?.parentId })
            .where(eq(categories.id, id));
        for (const [index, placed] of order.entries()) {
            await tx
                .update(categories)
                .set({ position: index + 1 })
                .where(eq(categories.id, placed));
        }
    });
}

export async function deleteCategory(db: Database, id: number, agreedProducts: number) {
    await changeTree(db, async (tx) => {
        const [category] = await tx.select().from(categories).where(eq(categories.id, id)).for('update');
        if (!category) throw new AppError('not_found');
        const [inside] = await tx.select().from(categories).where(eq(categories.parentId, id)).limit(1);
        const unlinked = await tx
            .update(products)
            .set({ categoryId: null, version: sql`${products.version} + 1` })
            .where(eq(products.categoryId, id))
            .returning({ deletedAt: products.deletedAt });
        const live = unlinked.filter(({ deletedAt }) => !deletedAt);
        if (inside || live.length !== agreedProducts) throw new AppError('category_changed');
        await tx.delete(categories).where(eq(categories.id, id));
    });
}
