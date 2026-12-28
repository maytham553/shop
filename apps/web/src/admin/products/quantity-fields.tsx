import type { ComponentProps } from 'react';
import { useTranslate } from '../../shared/context.tsx';
import type { TextKey } from '../../shared/locale.ts';
import { Picture } from '../../shared/picture.tsx';
import { parseQuantity } from '../amount-text.ts';
import { Field, inputStyle } from '../field.tsx';
import { Rows } from '../rows.tsx';
import type { Product } from './load.ts';

function QuantityInput({ className = '', value, ...input }: Readonly<ComponentProps<'input'> & { value: string }>) {
    const translate = useTranslate();
    const problem = parseQuantity(value) === undefined ? translate('qty.unclear', { n: 10 }) : '';
    return (
        <input
            ref={(element) => {
                element?.setCustomValidity(problem);
            }}
            dir="ltr"
            inputMode="numeric"
            autoComplete="off"
            value={value}
            {...input}
            aria-invalid={problem !== ''}
            className={`${inputStyle} tabular-nums ${className}`}
        />
    );
}

interface QuantityFieldsProps {
    readonly variants: Product['variants'];
    readonly saved: Extract<TextKey, 'left' | 'stock.recorded'>;
    readonly required: boolean;
    readonly valueOf: (variant: Product['variants'][number]) => string;
    readonly onType: (variantId: number, typed: string) => void;
}

export function QuantityFields({ variants, saved, required, valueOf, onType }: QuantityFieldsProps) {
    const translate = useTranslate();
    const [first, ...others] = variants;
    const inputProps = (variant: Product['variants'][number]) => ({
        required,
        placeholder: '0',
        value: valueOf(variant),
        onChange: (event: { target: { value: string } }) => {
            onType(variant.id, event.target.value);
        },
    });

    if (!first) return null;
    if (others.length === 0) {
        return (
            <Field label={translate('qty')} hint={translate(saved, { n: first.quantity })}>
                {(control) => <QuantityInput {...inputProps(first)} {...control} />}
            </Field>
        );
    }
    return (
        <Rows>
            {variants.map((variant) => (
                <li key={variant.id} className="flex min-h-16 items-center gap-3 py-3">
                    <Picture path={variant.picture} alt="" use="thumb" />
                    <div className="grid min-w-0 flex-1 gap-0.5">
                        <div className="font-medium wrap-anywhere">
                            <bdi>{variant.label}</bdi>
                        </div>
                        <span className="text-sm text-muted">{translate(saved, { n: variant.quantity })}</span>
                    </div>
                    <div className="w-24 flex-none">
                        <QuantityInput aria-label={variant.label} className="text-center" {...inputProps(variant)} />
                    </div>
                </li>
            ))}
        </Rows>
    );
}
