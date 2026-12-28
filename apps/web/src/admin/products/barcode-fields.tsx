import { productLimits } from '@shop/contracts';
import { useId, type KeyboardEvent } from 'react';
import { useTranslate } from '../../shared/context.tsx';
import { inputStyle, TextField } from '../field.tsx';
import { Rows } from '../rows.tsx';

function ignoreEnter(event: KeyboardEvent) {
    if (event.key === 'Enter') event.preventDefault();
}

const barcodeInput = {
    dir: 'ltr',
    autoComplete: 'off',
    maxLength: productLimits.barcode,
    onKeyDown: ignoreEnter,
};

interface BarcodeFieldsProps {
    readonly variants: { id: number; label: string }[];
    readonly barcodes: Record<number, string>;
    readonly onChange: (barcodes: Record<number, string>) => void;
}

export function BarcodeFields({ variants, barcodes, onChange }: BarcodeFieldsProps) {
    const translate = useTranslate();
    const id = useId();
    const [first, ...others] = variants;
    const inputProps = (variantId: number) => ({
        ...barcodeInput,
        value: barcodes[variantId] ?? '',
        onChange: (event: { target: { value: string } }) => {
            onChange({ [variantId]: event.target.value });
        },
    });

    if (!first) return null;
    if (others.length === 0) {
        return (
            <TextField
                label={translate('item.barcode')}
                hint={translate('item.barcode.hint')}
                {...inputProps(first.id)}
            />
        );
    }
    return (
        <fieldset className="grid min-w-0 gap-1.5">
            <legend className="mb-1.5 font-medium">{translate('item.barcode')}</legend>
            <p className="text-sm text-muted">{translate('item.barcode.hint')}</p>
            <Rows>
                {variants.map((variant) => (
                    <li key={variant.id} className="flex min-h-16 items-center gap-3 py-3">
                        <label htmlFor={`${id}-${String(variant.id)}`} className="w-24 flex-none wrap-anywhere">
                            <bdi>{variant.label}</bdi>
                        </label>
                        <input
                            id={`${id}-${String(variant.id)}`}
                            className={`${inputStyle} min-w-0 flex-1`}
                            {...inputProps(variant.id)}
                        />
                    </li>
                ))}
            </Rows>
        </fieldset>
    );
}
