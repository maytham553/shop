import { useState } from 'react';
import { useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api, ApiError } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { parseQuantity } from '../amount-text.ts';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import type { loadProduct } from './load.ts';
import { NoteField } from './note-field.tsx';
import { QuantityFields } from './quantity-fields.tsx';

export function CountsPage() {
    const translate = useTranslate();
    const navigate = useNavigate();
    const { revalidate } = useRevalidator();
    const { id, name, variants } = useLoaderData<typeof loadProduct>();
    const saving = useSaving();
    const [typed, setTyped] = useState<Record<number, string>>({});
    const [note, setNote] = useState('');
    const back = `/products/${String(id)}`;

    async function save() {
        const lines = variants.flatMap(({ id: variantId, quantity }) => {
            const counted = parseQuantity(typed[variantId] ?? '');
            return typeof counted === 'number' ? [{ variantId, recorded: quantity, counted }] : [];
        });
        try {
            await api.api.main.products[':id'].counts.$post({ param: { id: String(id) }, json: { note, lines } });
        } catch (error) {
            if (error instanceof ApiError && error.code === 'count_changed') await revalidate();
            throw error;
        }
        await navigate(back, { replace: true });
    }

    return (
        <Page title={translate('stock.fix')} back={back} narrow>
            <form
                className="grid gap-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void saving.run(save);
                }}
            >
                <div className="grid gap-2">
                    <div className="font-semibold wrap-anywhere">
                        <bdi>{name}</bdi>
                    </div>
                    <p className="text-muted">{translate('stock.fix.body')}</p>
                </div>
                <QuantityFields
                    variants={variants}
                    saved="stock.recorded"
                    required
                    valueOf={({ id: variantId, quantity }) => typed[variantId] ?? String(quantity)}
                    onType={(variantId, text) => {
                        setTyped((current) => ({ ...current, [variantId]: text }));
                    }}
                />
                <NoteField label={translate('stock.fix.why')} value={note} onChange={setNote} />
                <ErrorNotice error={saving.error} />
                <ActionBar>
                    <Button type="submit" kind="primary" disabled={saving.busy}>
                        {translate('stock.fix.save')}
                    </Button>
                </ActionBar>
            </form>
        </Page>
    );
}
