import { useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { parseQuantity } from '../amount-text.ts';
import { MoneyField } from '../money-field.tsx';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import type { loadProduct } from './load.ts';
import { NoteField } from './note-field.tsx';
import { QuantityFields } from './quantity-fields.tsx';

export function StockInPage() {
    const translate = useTranslate();
    const navigate = useNavigate();
    const { id, name, variants } = useLoaderData<typeof loadProduct>();
    const saving = useSaving();
    const [code] = useState(() => crypto.randomUUID());
    const [typed, setTyped] = useState<Record<number, string>>({});
    const [price, setPrice] = useState<number | null>(null);
    const [note, setNote] = useState('');
    const lines = variants.flatMap((variant) => {
        const quantity = parseQuantity(typed[variant.id] ?? '');
        return quantity ? [{ variantId: variant.id, quantity }] : [];
    });
    const back = `/products/${String(id)}`;

    async function save() {
        if (price === null) throw new Error('The wholesale price is missing');
        await api.api.main.products[':id'].stock.$post({
            param: { id: String(id) },
            json: { code, price, note, lines },
        });
        await navigate(back, { replace: true });
    }

    return (
        <Page title={translate('stock.in')} back={back} narrow>
            <form
                className="grid gap-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void saving.run(save);
                }}
            >
                <div className="font-semibold wrap-anywhere">
                    <bdi>{name}</bdi>
                </div>
                <QuantityFields
                    variants={variants}
                    saved="left"
                    required={lines.length === 0}
                    valueOf={(variant) => typed[variant.id] ?? ''}
                    onType={(variantId, text) => {
                        setTyped((current) => ({ ...current, [variantId]: text }));
                    }}
                />
                <MoneyField
                    label={translate('wholesale')}
                    hint={translate('stock.in.hint')}
                    required
                    value={price}
                    onChange={setPrice}
                />
                <NoteField label={translate('note')} value={note} onChange={setNote} />
                <ErrorNotice error={saving.error} />
                <ActionBar>
                    <Button type="submit" kind="primary" disabled={saving.busy}>
                        {translate('stock.in.save')}
                    </Button>
                </ActionBar>
            </form>
        </Page>
    );
}
