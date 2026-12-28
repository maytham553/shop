import { useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { DateTime } from '../../shared/date-time.tsx';
import { MoneyField } from '../money-field.tsx';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import type { loadBatch } from './load.ts';

export function WholesalePage() {
    const translate = useTranslate();
    const navigate = useNavigate();
    const { product, batch } = useLoaderData<typeof loadBatch>();
    const saving = useSaving();
    const [price, setPrice] = useState<number | null>(batch.price);
    const back = `/products/${String(product.id)}`;

    async function save() {
        if (price === null) throw new Error('The wholesale price is missing');
        await api.api.main.products[':id'].stock[':batchId'].$put({
            param: { id: String(product.id), batchId: String(batch.id) },
            json: { price },
        });
        await navigate(back, { replace: true });
    }

    return (
        <Page title={translate('price.fix')} back={back} narrow>
            <form
                className="grid gap-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void saving.run(save);
                }}
            >
                <div className="grid gap-1">
                    <div className="font-semibold wrap-anywhere">
                        <bdi>{product.name}</bdi>
                    </div>
                    <div>
                        {translate('log.in')} · <DateTime at={batch.at} />
                    </div>
                    {batch.lines.map(
                        ({ variantId, label, quantity }) =>
                            label && (
                                <div key={variantId} className="text-muted">
                                    <bdi>
                                        {quantity} × {label}
                                    </bdi>
                                </div>
                            ),
                    )}
                </div>
                <MoneyField
                    label={translate('price.right')}
                    hint={translate('price.hint')}
                    required
                    value={price}
                    onChange={setPrice}
                />
                <ErrorNotice error={saving.error} />
                <ActionBar>
                    <Button type="submit" kind="primary" disabled={saving.busy}>
                        {translate('save')}
                    </Button>
                </ActionBar>
            </form>
        </Page>
    );
}
