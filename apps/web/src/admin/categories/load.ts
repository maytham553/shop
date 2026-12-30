import { api, ApiError } from '../../shared/api.ts';
import { findCategory, growTree } from './tree.ts';

export async function loadTree() {
    const { categories } = await (await api.api.main.categories.$get()).json();
    return growTree(categories);
}

export async function loadCategory(id = '') {
    const tree = await loadTree();
    const category = findCategory(tree, Number(id));
    if (!category) throw new ApiError('not_found');
    return { tree, category };
}
