import { describe, expect, it } from 'vitest';
import {
    addOption,
    changeOption,
    draftOf,
    emptyValue,
    toggleOption,
    variantsToLabel,
} from '../src/admin/products/draft.ts';

const color = { id: 1, name: 'Black', picture: 'products/1/0123456789ab', deleted: false };
const withoutValue = { id: 10, colorId: 1, valueId: null, barcode: null };
const with41 = { id: 11, colorId: 1, valueId: 5, barcode: null };

function product(...values: { id: number; name: string; deleted: boolean }[]) {
    return {
        id: 1,
        version: 1,
        name: 'Watch',
        price: 80_000,
        description: null,
        optionName: 'Size',
        searchWords: null,
        categoryId: null,
        kind: 'public' as const,
        colors: [color],
        values,
        variants: [withoutValue, with41],
    };
}

function shown(saved: ReturnType<typeof product>, change: { toggle?: boolean; add?: string }) {
    const draft = draftOf(saved);
    const [first] = draft.values;
    if (change.toggle && first) draft.values = toggleOption(draft.values, first);
    if (change.add) draft.values = addOption(draft.values, { ...emptyValue, name: change.add });
    return variantsToLabel(draft, saved.variants).map(({ id }) => id);
}

it('gives a deleted value its saved name back when its field was emptied', () => {
    const { values } = draftOf(product({ id: 5, name: '41', deleted: false }));
    const deleteNamed = (name: string) =>
        changeOption(values, 5, { name }).flatMap((value, _, all) => toggleOption(all, value));
    expect(deleteNamed(' ')).toMatchObject([{ name: '41', deleted: true }]);
    expect(deleteNamed('42')).toMatchObject([{ name: '42', deleted: true }]);
});

describe('the variants that can take a barcode', () => {
    const live = product({ id: 5, name: '41', deleted: false });
    const deleted = product({ id: 5, name: '41', deleted: true });

    it.each([
        ['a live value', live, {}, [11]],
        ['its only value deleted', live, { toggle: true }, [10]],
        ['its only value replaced by a new one', live, { toggle: true, add: '45' }, []],
        ['no live value', deleted, {}, [10]],
        ['its first live value', deleted, { add: '45' }, []],
        ['a deleted value restored', deleted, { toggle: true }, [11]],
    ])('are right for a product with %s', (_, saved, change, expected) => {
        expect(shown(saved, change)).toEqual(expected);
    });
});

it('keeps a hidden product hidden when something else is edited', () => {
    expect(draftOf({ ...product(), kind: 'hidden' }).kind).toBe('hidden');
});
