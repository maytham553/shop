import { barcodeSchema, productLimits } from '@shop/contracts';
import { useId, type ComponentProps, type KeyboardEvent } from 'react';
import { useTranslate } from '../../shared/context.tsx';
import { Field, inputStyle } from '../field.tsx';
import { Rows } from '../rows.tsx';
import { ScanButton } from '../scan/scanner.tsx';

function ignoreEnter(event: KeyboardEvent) {
    if (event.key === 'Enter') event.preventDefault();
}

function isBoxBarcode(text: string) {
    return barcodeSchema.safeParse(text).success;
}

interface BarcodeInputProps extends Omit<ComponentProps<'input'>, 'value' | 'onChange'> {
    readonly value: string;
    readonly onChange: (barcode: string) => void;
}

function BarcodeInput({ value, onChange, ...input }: Readonly<BarcodeInputProps>) {
    const translate = useTranslate();
    const problem = isBoxBarcode(value) ? '' : translate('scan.not_box');
    return (
        <div className="flex min-w-0 flex-1 items-center gap-3">
            <input
                ref={(element) => {
                    element?.setCustomValidity(problem);
                }}
                dir="ltr"
                autoComplete="off"
                maxLength={productLimits.barcode}
                className={`${inputStyle} min-w-0 flex-1`}
                value={value}
                onChange={(event) => {
                    onChange(event.target.value);
                }}
                onKeyDown={ignoreEnter}
                {...input}
                aria-invalid={problem !== ''}
            />
            <ScanButton
                kind="icon"
                closeText="back"
                find={(text) => Promise.resolve(text)}
                onFound={(text) => {
                    if (text.includes('://') || !isBoxBarcode(text)) return { refused: 'scan.not_box' };
                    onChange(text);
                    return { finished: true };
                }}
            />
        </div>
    );
}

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
        value: barcodes[variantId] ?? '',
        onChange: (barcode: string) => {
            onChange({ [variantId]: barcode });
        },
    });

    if (!first) return null;
    if (others.length === 0) {
        return (
            <Field label={translate('item.barcode')} hint={translate('item.barcode.hint')}>
                {(control) => <BarcodeInput {...inputProps(first.id)} {...control} />}
            </Field>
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
                        <BarcodeInput id={`${id}-${String(variant.id)}`} {...inputProps(variant.id)} />
                    </li>
                ))}
            </Rows>
        </fieldset>
    );
}
