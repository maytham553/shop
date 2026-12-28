import { stockLimits } from '@shop/contracts';
import { useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { piecesText } from '../../shared/line-text.ts';
import { Picture } from '../../shared/picture.tsx';
import { Stepper } from '../../shared/stepper.tsx';
import { parseQuantity } from '../amount-text.ts';
import { MoneyField } from '../money-field.tsx';
import { Page } from '../page.tsx';
import { Row, Rows } from '../rows.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { ScanButton } from '../scan/scanner.tsx';
import { findScanned, type loadProduct } from './load.ts';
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
    const quantityOf = (variantId: number) => parseQuantity(typed[variantId] ?? '') ?? 0;
    const added = variants.filter((variant) => quantityOf(variant.id) > 0);
    const lines = added.map((variant) => ({ variantId: variant.id, quantity: quantityOf(variant.id) }));
    const back = `/products/${String(id)}`;

    function setQuantity(variantId: number, text: string) {
        setTyped((current) => ({ ...current, [variantId]: text }));
    }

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
                <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1 font-semibold wrap-anywhere">
                        <bdi>{name}</bdi>
                    </div>
                    <ScanButton
                        kind="plain"
                        closeText="back"
                        find={findScanned}
                        onFound={(found) => {
                            const variant = variants.find((known) => known.id === found?.variantId);
                            if (!variant) return { refused: 'scan.other' };
                            const quantity = quantityOf(variant.id) + 1;
                            setQuantity(variant.id, String(quantity));
                            return { added: piecesText({ name, label: variant.label, quantity }) };
                        }}
                    >
                        <>
                            {added.length > 0 && (
                                <Rows>
                                    {added.map(({ id: variantId, label, picture }) => (
                                        <Row
                                            key={variantId}
                                            start={<Picture path={picture} alt="" use="thumb" />}
                                            title={<bdi>{label || name}</bdi>}
                                            end={
                                                <Stepper
                                                    name={label || name}
                                                    value={quantityOf(variantId)}
                                                    max={stockLimits.quantity}
                                                    onChange={(quantity) => {
                                                        setQuantity(variantId, quantity > 0 ? String(quantity) : '');
                                                    }}
                                                />
                                            }
                                        />
                                    ))}
                                </Rows>
                            )}
                        </>
                    </ScanButton>
                </div>
                <QuantityFields
                    variants={variants}
                    saved="left"
                    required={lines.length === 0}
                    valueOf={(variant) => typed[variant.id] ?? ''}
                    onType={setQuantity}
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
