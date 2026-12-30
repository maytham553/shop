import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocale, useShop } from '../shared/context.tsx';
import { currencySymbol } from '../shared/money.tsx';
import { amountText, parseAmount } from './amount-text.ts';
import { Field, UnitInput } from './field.tsx';

interface MoneyFieldProps {
    readonly label: string;
    readonly labelInside?: boolean;
    readonly form?: string;
    readonly hint?: string;
    readonly error?: string | undefined;
    readonly required?: boolean;
    readonly disabled?: boolean;
    readonly value: number | null;
    readonly onChange: (value: number | null) => void;
}

export function MoneyField({
    label,
    labelInside,
    form,
    hint,
    error,
    required,
    disabled,
    value,
    onChange,
}: MoneyFieldProps) {
    const { language, translate } = useLocale();
    const shop = useShop();
    const decimals = shop.currencyDecimals;
    const [typed, setTyped] = useState<string | null>(null);
    const [focused, setFocused] = useState(false);
    const amount = typed === null ? value : parseAmount(typed, decimals);
    const unclear = amount === undefined;
    if ((amount ?? null) !== value) setTyped(null);
    const problem = unclear ? translate('amount.unclear', { n: (1500).toFixed(decimals) }) : '';

    return (
        <Field label={label} labelHidden={labelInside} hint={hint} error={problem || error}>
            {(control) => (
                <UnitInput
                    unit={currencySymbol(language, shop)}
                    form={form}
                    placeholder={labelInside ? label : undefined}
                    required={required}
                    disabled={disabled}
                    ref={(input) => input?.setCustomValidity(problem || (error ?? ''))}
                    inputMode={decimals === 0 ? 'numeric' : 'decimal'}
                    autoComplete="off"
                    value={typed ?? amountText(value, decimals, !focused)}
                    onFocus={(event) => {
                        const input = event.currentTarget;
                        const allSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
                        flushSync(() => {
                            setFocused(true);
                        });
                        if (allSelected) input.select();
                    }}
                    onChange={(event) => {
                        const read = parseAmount(event.target.value, decimals);
                        setTyped(read === null ? '' : event.target.value);
                        onChange(read ?? null);
                    }}
                    onBlur={() => {
                        setFocused(false);
                        if (!unclear) setTyped(null);
                    }}
                    {...control}
                />
            )}
        </Field>
    );
}
