import { maxCategoryName } from '@shop/contracts';
import { useState } from 'react';
import { useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api, ApiError, errorText } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Field, inputStyle, TextField } from '../field.tsx';
import { Page } from '../page.tsx';
import { PictureField } from '../picture-field.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { CategoryField } from './category-field.tsx';
import { DeleteCategory } from './delete-category.tsx';
import type { loadCategory, loadTree } from './load.ts';
import { besides, placesFor, type Category } from './tree.ts';

const first = '0';

async function uploadPicture(file: File) {
    const response = await api.api.main.categories.pictures.$post(undefined, { init: { body: file } });
    return (await response.json()).picture;
}

interface OrderFieldProps {
    readonly others: Category[];
    readonly value: number | null;
    readonly onChange: (after: number | null) => void;
}

function OrderField({ others, value, onChange }: OrderFieldProps) {
    const translate = useTranslate();
    return (
        <Field label={translate('cat.after')}>
            {(control) => (
                <div className="relative">
                    <select
                        className={`${inputStyle} appearance-none pe-11`}
                        value={String(value ?? first)}
                        onChange={(event) => {
                            onChange(event.target.value === first ? null : Number(event.target.value));
                        }}
                        {...control}
                    >
                        <option value={first}>{translate('cat.first')}</option>
                        {others.map(({ id, name }) => (
                            <option key={id} value={id}>
                                {translate('cat.behind', { name })}
                            </option>
                        ))}
                    </select>
                    <Icon name="down" className="pointer-events-none absolute inset-e-3 top-3.25 size-5.5 text-muted" />
                </div>
            )}
        </Field>
    );
}

interface CategoryFormProps {
    readonly tree: Category[];
    readonly category?: Category;
}

function CategoryForm({ tree, category }: CategoryFormProps) {
    const translate = useTranslate();
    const navigate = useNavigate();
    const { revalidate } = useRevalidator();
    const saving = useSaving();
    const [name, setName] = useState(category?.name ?? '');
    const [picture, setPicture] = useState(category?.picture ?? null);
    const [chosenParentId, setChosenParentId] = useState<number | null>();
    const [chosenAfter, setChosenAfter] = useState<number | null>();
    const { others, before } = category ? besides(tree, category) : { others: [], before: undefined };
    const after = chosenAfter === undefined ? (before?.id ?? null) : chosenAfter;
    const parentId = chosenParentId === undefined ? (category?.parentId ?? null) : chosenParentId;
    const staysInPlace = parentId === category?.parentId;
    const nameIsUsed = saving.error instanceof ApiError && saving.error.code === 'category_exists';

    async function save() {
        const isMoved = !staysInPlace || chosenAfter !== undefined;
        const place = isMoved ? { parentId, ...(staysInPlace && { after }) } : undefined;
        try {
            if (category) {
                const param = { id: String(category.id) };
                await api.api.main.categories[':id'].$put({ param, json: { name, picture, place } });
            } else {
                await api.api.main.categories.$post({ json: { name, picture, parentId } });
            }
        } catch (error) {
            if (error instanceof ApiError && error.code === 'category_changed') {
                setChosenAfter(undefined);
                await revalidate();
            }
            throw error;
        }
        await navigate('/categories', { replace: true });
    }

    return (
        <form
            className="grid gap-8"
            onSubmit={(event) => {
                event.preventDefault();
                void saving.run(save);
            }}
        >
            {!nameIsUsed && <ErrorNotice error={saving.error} />}
            <TextField
                label={translate('cat.name')}
                error={nameIsUsed ? errorText(saving.error, translate) : undefined}
                required
                pattern=".*\S.*"
                maxLength={maxCategoryName}
                autoComplete="off"
                value={name}
                onChange={(event) => {
                    setName(event.target.value);
                    saving.clear();
                }}
            />
            <PictureField
                label={translate('cat.picture')}
                hint={translate('cat.picture.hint')}
                use="tile"
                value={picture}
                upload={uploadPicture}
                onChange={setPicture}
            />
            <CategoryField
                label={translate('cat.inside')}
                noneText={translate('cat.top')}
                categories={placesFor(tree, category)}
                value={parentId}
                onChange={(id) => {
                    setChosenParentId(id);
                    saving.clear();
                }}
            />
            {category && staysInPlace && others.length > 0 && (
                <OrderField others={others} value={after} onChange={setChosenAfter} />
            )}
            <ActionBar>
                <Button type="submit" kind="primary" disabled={saving.busy}>
                    {translate(category ? 'save' : 'add')}
                </Button>
            </ActionBar>
        </form>
    );
}

export function AddCategoryPage() {
    const translate = useTranslate();
    const tree = useLoaderData<typeof loadTree>();
    return (
        <Page title={translate('cat.add')} back="/categories" narrow>
            <CategoryForm tree={tree} />
        </Page>
    );
}

export function EditCategoryPage() {
    const translate = useTranslate();
    const { tree, category } = useLoaderData<typeof loadCategory>();
    return (
        <Page title={translate('cat.edit')} back="/categories" narrow>
            <CategoryForm tree={tree} category={category} />
            <DeleteCategory category={category} />
        </Page>
    );
}
