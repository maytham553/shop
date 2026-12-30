import { productLimits } from '@shop/contracts';
import { useRef, useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api, ApiError } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useShop, useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { CategoryField } from '../categories/category-field.tsx';
import { loadTree } from '../categories/load.ts';
import { listAll, type Category } from '../categories/tree.ts';
import { ConfirmDialog } from '../confirm-dialog.tsx';
import { CheckField, Field, inputStyle, TextField } from '../field.tsx';
import { MoneyField } from '../money-field.tsx';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { BarcodeFields } from './barcode-fields.tsx';
import { draftOf, emptyDraft, live, newVariant, variantsToLabel, type ProductDraft } from './draft.ts';
import type { loadProductToEdit, ProductToEdit } from './load.ts';
import { ColorsField, ValuesField } from './option-fields.tsx';

function usePictureUpload(savedId: number | undefined) {
    const productId = useRef(savedId);
    const previous = useRef<Promise<unknown>>(Promise.resolve());

    async function send(file: File) {
        const query = productId.current === undefined ? {} : { productId: String(productId.current) };
        const response = await api.api.main.products.pictures.$post({ query }, { init: { body: file } });
        const added = await response.json();
        productId.current = added.productId;
        return added.picture;
    }

    function upload(file: File) {
        const sending = previous.current.then(() => send(file));
        previous.current = sending.catch(() => null);
        return sending;
    }

    return { productId, upload };
}

interface ProductFormProps {
    readonly product?: ProductToEdit;
    readonly tree: Category[];
}

function ProductForm({ product, tree: firstTree }: ProductFormProps) {
    const translate = useTranslate();
    const navigate = useNavigate();
    const { currency } = useShop();
    const saving = useSaving();
    const { productId, upload } = usePictureUpload(product?.id);
    const [tree, setTree] = useState(firstTree);
    const [draft, setDraft] = useState(product ? draftOf(product) : emptyDraft);
    const hasOneVariant = live(draft.colors).length === 1 && live(draft.values).length <= 1;
    const newVariants = hasOneVariant ? [{ id: newVariant, label: '' }] : [];
    const variants = product ? variantsToLabel(draft, product.variants) : newVariants;

    function change(part: Partial<ProductDraft>) {
        setDraft((current) => ({ ...current, ...part }));
    }

    const asksToHide = saving.error instanceof ApiError && saving.error.code === 'pieces_hidden';

    async function reloadTree(error: unknown) {
        if (error instanceof ApiError && error.code === 'category_changed') setTree(await loadTree());
        throw error;
    }

    async function save(hidePieces: boolean) {
        const { price, barcodes, ...rest } = draft;
        const id = productId.current;
        if (price === null || id === undefined) throw new Error('The price or the picture is missing');
        const details = { ...rest, price };
        const barcodeOf = (variantId: number) => barcodes[variantId] ?? '';
        if (product) {
            const sent = variants.map((variant) => ({ variantId: variant.id, barcode: barcodeOf(variant.id) }));
            await api.api.main.products[':id'].$put({
                param: { id: String(id) },
                json: { ...details, version: product.version, barcodes: sent, hidePieces },
            });
        } else {
            const barcode = hasOneVariant ? barcodeOf(newVariant) : '';
            await api.api.main.products.$post({ json: { ...details, id, currency, barcode } });
        }
        await navigate(`/products/${String(id)}`, { replace: true });
    }

    return (
        <>
            <form
                className="grid gap-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void saving.run(() => save(false).catch(reloadTree));
                }}
            >
                <ColorsField
                    options={draft.colors}
                    upload={upload}
                    onChange={(update) => {
                        setDraft((current) => ({ ...current, colors: update(current.colors) }));
                    }}
                />
                <TextField
                    label={translate('item.name')}
                    required
                    pattern=".*\S.*"
                    maxLength={productLimits.name}
                    autoComplete="off"
                    value={draft.name}
                    onChange={(event) => {
                        change({ name: event.target.value });
                    }}
                />
                <MoneyField
                    label={translate('price')}
                    hint={translate('item.price.hint')}
                    required
                    value={draft.price}
                    onChange={(price) => {
                        change({ price });
                    }}
                />
                {(tree.length > 0 || draft.categoryId !== null) && (
                    <CategoryField
                        label={translate('item.cat')}
                        noneText={translate('item.cat.no')}
                        categories={listAll(tree)}
                        value={draft.categoryId}
                        onChange={(categoryId) => {
                            change({ categoryId });
                        }}
                    />
                )}
                <Field label={translate('item.about')}>
                    {(control) => (
                        <textarea
                            dir="auto"
                            rows={3}
                            className={inputStyle}
                            maxLength={productLimits.description}
                            value={draft.description}
                            onChange={(event) => {
                                change({ description: event.target.value });
                            }}
                            {...control}
                        />
                    )}
                </Field>
                <div className="grid gap-4">
                    <TextField
                        label={translate('item.option')}
                        hint={translate('item.option.hint')}
                        placeholder={translate('item.option.ph')}
                        required={live(draft.values).length > 0}
                        pattern=".*\S.*"
                        maxLength={productLimits.optionName}
                        autoComplete="off"
                        value={draft.optionName}
                        onChange={(event) => {
                            change({ optionName: event.target.value });
                        }}
                    />
                    <ValuesField
                        options={draft.values}
                        onChange={(update) => {
                            setDraft((current) => ({ ...current, values: update(current.values) }));
                        }}
                    />
                </div>
                <CheckField
                    label={translate('item.hide')}
                    hint={translate('item.hide.hint')}
                    checked={draft.kind === 'hidden'}
                    onChange={(event) => {
                        change({ kind: event.target.checked ? 'hidden' : 'public' });
                    }}
                />
                <details
                    open={product !== undefined}
                    className="group"
                    onInvalidCapture={(event) => {
                        event.currentTarget.open = true;
                    }}
                >
                    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
                        {translate('item.more')}
                        <Icon name="down" className="size-5.5 group-open:rotate-180" />
                    </summary>
                    <div className="grid gap-8">
                        <TextField
                            label={translate('item.words')}
                            hint={translate('item.words.hint')}
                            maxLength={productLimits.searchWords}
                            autoComplete="off"
                            value={draft.searchWords}
                            onChange={(event) => {
                                change({ searchWords: event.target.value });
                            }}
                        />
                        <BarcodeFields
                            variants={variants}
                            barcodes={draft.barcodes}
                            onChange={(typed) => {
                                change({ barcodes: { ...draft.barcodes, ...typed } });
                            }}
                        />
                    </div>
                </details>
                {!asksToHide && <ErrorNotice error={saving.error} />}
                <ActionBar>
                    <Button type="submit" kind="primary" disabled={saving.busy}>
                        {translate('save')}
                    </Button>
                </ActionBar>
            </form>
            {asksToHide && (
                <ConfirmDialog
                    title={translate('item.hide.title')}
                    body={translate('error.pieces_hidden')}
                    confirm={translate('save')}
                    onConfirm={() => void saving.run(() => save(true).catch(reloadTree))}
                    onClose={saving.clear}
                />
            )}
        </>
    );
}

export function AddProductPage() {
    const translate = useTranslate();
    const tree = useLoaderData<typeof loadTree>();
    return (
        <Page title={translate('item.add')} back="/products" narrow>
            <ProductForm tree={tree} />
        </Page>
    );
}

export function EditProductPage() {
    const translate = useTranslate();
    const { product, tree } = useLoaderData<typeof loadProductToEdit>();
    return (
        <Page title={translate('item.edit')} back={`/products/${String(product.id)}`} narrow>
            <ProductForm product={product} tree={tree} />
        </Page>
    );
}
