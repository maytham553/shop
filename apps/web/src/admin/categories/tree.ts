import { categoryLevels } from '@shop/contracts';
import { simplify } from '../search-names.ts';

interface SavedCategory {
    id: number;
    name: string;
    parentId: number | null;
    picture: string | null;
    products: number;
}

export interface Category extends SavedCategory {
    above: string[];
    inside: Category[];
    productsBelow: number;
}

export function growTree(saved: SavedCategory[], parentId: number | null = null, above: string[] = []): Category[] {
    return saved
        .filter((category) => category.parentId === parentId)
        .map((category) => {
            const inside = growTree(saved, category.id, [...above, category.name]);
            const productsBelow = inside.reduce((sum, below) => sum + below.productsBelow, category.products);
            return { ...category, above, inside, productsBelow };
        });
}

export function listAll(tree: Category[]): Category[] {
    return tree.flatMap((category) => [category, ...listAll(category.inside)]);
}

export function findCategory(tree: Category[], id: number | null) {
    return listAll(tree).find((category) => category.id === id);
}

export function besides(tree: Category[], { id, parentId }: Category) {
    const siblings = findCategory(tree, parentId)?.inside ?? tree;
    const at = siblings.findIndex((category) => category.id === id);
    return { others: siblings.toSpliced(at, 1), before: siblings[at - 1] };
}

export function placesFor(tree: Category[], moved?: Category) {
    const own = moved ? listAll([moved]) : [];
    const deepest = Math.max(0, ...own.map(({ above }) => above.length));
    const levels = moved ? deepest - moved.above.length + 1 : 1;
    return listAll(tree).filter(
        ({ id, above }) => !own.some((category) => category.id === id) && above.length + 1 + levels <= categoryLevels,
    );
}

export function searchPlaces<T extends { name: string; above: string[] }>(places: T[], typed: string) {
    const words = simplify(typed).split(/\s+/).map(withoutArticle);
    return places.filter(({ name, above }) => {
        const text = simplify([name, ...above].join(' '));
        return words.every((word) => text.includes(word));
    });
}

function withoutArticle(word: string) {
    return word.replace(/^ال(?=.)/, '');
}
