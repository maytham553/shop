import { writeLabelLink } from '@shop/contracts';
import { useState } from 'react';
import { useLoaderData } from 'react-router';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { splitStyle } from '../../shared/split.ts';
import { parseQuantity } from '../amount-text.ts';
import { Page } from '../page.tsx';
import { QrCode } from '../qr-code.tsx';
import type { loadProduct } from './load.ts';
import { QuantityFields } from './quantity-fields.tsx';

const mostLabels = 99;

const paper = {
    page: 'size: A4; margin: 10mm',
    columns: 'grid-cols-2 md:grid-cols-4 print:grid-cols-4',
    code: 'size-[23mm]',
};

function limited(typed: string) {
    return (parseQuantity(typed) ?? 0) > mostLabels ? String(mostLabels) : typed;
}

export function LabelsPage() {
    const translate = useTranslate();
    const { id, name, variants } = useLoaderData<typeof loadProduct>();
    const [typed, setTyped] = useState<Record<number, string>>(() =>
        Object.fromEntries(variants.map((variant) => [variant.id, limited(String(variant.quantity || ''))])),
    );
    const labels = variants.flatMap((variant) =>
        Array.from({ length: parseQuantity(typed[variant.id] ?? '') ?? 0 }, (_, index) => ({ ...variant, index })),
    );

    return (
        <Page title={translate('labels')} back={`/products/${String(id)}`}>
            <style>{`@page { ${paper.page} }`}</style>
            <div className={`${splitStyle} print:block`}>
                <form
                    className="grid content-start gap-4 lg:col-start-2 lg:row-start-1 print:hidden"
                    onSubmit={(event) => {
                        event.preventDefault();
                        print();
                    }}
                >
                    <QuantityFields
                        variants={variants}
                        saved="left"
                        required={false}
                        valueOf={(variant) => typed[variant.id] ?? ''}
                        onType={(variantId, text) => {
                            setTyped((current) => ({ ...current, [variantId]: limited(text) }));
                        }}
                    />
                    <Button type="submit" kind="primary" disabled={labels.length === 0}>
                        <Icon name="print" />
                        {translate('print')}
                    </Button>
                </form>
                {labels.length > 0 && (
                    <ul className={`grid content-start ${paper.columns}`}>
                        {labels.map(({ id: variantId, label, index }) => (
                            <li
                                key={`${String(variantId)}-${String(index)}`}
                                className="grid break-inside-avoid content-start justify-items-center gap-2 bg-paper p-3 outline -outline-offset-[0.5px] outline-edge text-center text-sm leading-snug wrap-anywhere"
                            >
                                <QrCode
                                    text={writeLabelLink(location.origin, { productId: id, variantId })}
                                    className={paper.code}
                                />
                                <div className="min-w-0">
                                    <bdi>{name}</bdi>
                                    {label && (
                                        <div className="font-semibold">
                                            <bdi>{label}</bdi>
                                        </div>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </Page>
    );
}
