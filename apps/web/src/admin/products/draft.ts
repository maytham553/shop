import { sameName, type ProductKind } from '@shop/contracts';
import type { ProductToEdit } from './load.ts';

export interface ValueDraft {
    key: number;
    id: number | undefined;
    name: string;
    savedName: string;
    deleted: boolean;
}

export interface ColorDraft extends ValueDraft {
    picture: string;
}

export interface ProductDraft {
    name: string;
    price: number | null;
    description: string;
    optionName: string;
    searchWords: string;
    categoryId: number | null;
    kind: ProductKind;
    colors: ColorDraft[];
    values: ValueDraft[];
    barcodes: Record<number, string>;
}

export const newVariant = 0;

export const emptyColor = { id: undefined, name: '', savedName: '', picture: '', deleted: false };
export const emptyValue = { id: undefined, name: '', savedName: '', deleted: false };

export const emptyDraft: ProductDraft = {
    name: '',
    price: null,
    description: '',
    optionName: '',
    searchWords: '',
    categoryId: null,
    kind: 'public',
    colors: [{ key: -1, ...emptyColor }],
    values: [],
    barcodes: {},
};

export function draftOf(product: ProductToEdit): ProductDraft {
    return {
        name: product.name,
        price: product.price,
        description: product.description ?? '',
        optionName: product.optionName ?? '',
        searchWords: product.searchWords ?? '',
        categoryId: product.categoryId,
        kind: product.kind,
        colors: product.colors.map((color) => {
            const name = color.name ?? '';
            return { ...color, key: color.id, name, savedName: name };
        }),
        values: product.values.map((value) => ({ ...value, key: value.id, savedName: value.name })),
        barcodes: Object.fromEntries(product.variants.map(({ id, barcode }) => [id, barcode ?? ''])),
    };
}

export function live<T extends ValueDraft>(options: T[]) {
    return options.filter(({ deleted }) => !deleted);
}

export function addOption<T extends ValueDraft>(options: T[], added: Omit<T, 'key'>) {
    const key = Math.min(0, ...options.map((option) => option.key)) - 1;
    return [...options, { ...added, key } as T];
}

export function changeOption<T extends ValueDraft>(options: T[], key: number, change: Partial<T>) {
    return options.map((option) => (option.key === key ? { ...option, ...change } : option));
}

export function toggleOption<T extends ValueDraft>(options: T[], { key, id, name, savedName, deleted }: T) {
    if (id === undefined) return options.filter((option) => option.key !== key);
    return changeOption(options, key, { deleted: !deleted, name: name.trim() ? name : savedName } as Partial<T>);
}

export function isRepeated(options: ValueDraft[], { key, name }: ValueDraft) {
    const same = live(options).filter((option) => sameName(option.name, name));
    return name.trim() !== '' && same.length > 1 && same[0]?.key !== key;
}

export function variantsToLabel({ colors, values }: ProductDraft, saved: ProductToEdit['variants']) {
    return saved.flatMap(({ id, colorId, valueId }) => {
        const color = live(colors).find((option) => option.id === colorId);
        const value = valueId === null ? undefined : live(values).find((option) => option.id === valueId);
        const isShown = valueId === null ? live(values).length === 0 : value !== undefined;
        if (!color || !isShown) return [];
        return [{ id, label: [color.name, value?.name].filter(Boolean).join(' · ') }];
    });
}
