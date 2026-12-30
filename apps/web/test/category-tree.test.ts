import { describe, expect, it } from 'vitest';
import { besides, findCategory, growTree, listAll, placesFor, searchPlaces } from '../src/admin/categories/tree.ts';

const saved = [
    { id: 1, name: 'صوتيات', parentId: null, products: 1 },
    { id: 2, name: 'سماعات', parentId: 1, products: 0 },
    { id: 3, name: 'سماعات أذن', parentId: 2, products: 12 },
    { id: 4, name: 'مكبّرات', parentId: 1, products: 2 },
    { id: 5, name: 'Watches 4K', parentId: null, products: 5 },
].map((category) => ({ ...category, picture: null }));
const tree = growTree(saved);
const ids = (categories: { id: number }[]) => categories.map(({ id }) => id);

function find(id: number) {
    const category = findCategory(tree, id);
    if (!category) throw new Error(`No category ${String(id)}`);
    return category;
}

it('counts the products of every level below', () => {
    expect(listAll(tree).map(({ id, productsBelow }) => [id, productsBelow])).toEqual([
        [1, 15],
        [2, 12],
        [3, 12],
        [4, 2],
        [5, 5],
    ]);
    expect(find(3).above).toEqual(['صوتيات', 'سماعات']);
});

describe('the places of a category', () => {
    it('leave out the third level, itself, what is inside it, and what would make a fourth level', () => {
        expect(ids(placesFor(tree))).toEqual([1, 2, 4, 5]);
        expect(ids(placesFor(tree, find(3)))).toEqual([1, 2, 4, 5]);
        expect(ids(placesFor(tree, find(2)))).toEqual([1, 5]);
        expect(ids(placesFor(tree, find(1)))).toEqual([]);
        expect(ids(placesFor(tree, find(5)))).toEqual([1, 2, 4]);
    });

    it('know what stands beside it', () => {
        expect(besides(tree, find(4))).toMatchObject({ others: [{ id: 2 }], before: { id: 2 } });
        expect(besides(tree, find(1))).toMatchObject({ others: [{ id: 5 }], before: undefined });
    });

    it.each([
        ['', [1, 2, 3, 4, 5]],
        ['الصوتيات', [1, 2, 3, 4]],
        ['اذن', [3]],
        ['مكبرات', [4]],
        ['4k', [5]],
        ['x', []],
    ])('are found by their name or a name above, as with "%s"', (typed, found) => {
        expect(ids(searchPlaces(listAll(tree), typed))).toEqual(found);
    });
});
