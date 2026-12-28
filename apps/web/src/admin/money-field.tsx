import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocale, useShop } from '../shared/context.tsx';
import { currencySymbol } from '../shared/money.tsx';
import { amountText, parseAmount } from './amount-text.ts';
import { Field, inputStyle } from './field.tsx';

interface MoneyFieldProps {
    readonly label: string;
    readonly hint?: string;
    readonly error?: string | undefined;
    readonly value: number | null;
    readonly onChange: (value: number | null) => void;
}

export function MoneyField({ label, hint, error, value, onChange }: MoneyFieldProps) {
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
        <Field label={label} hint={hint} error={problem || error}>
            {(control) => (
                <div className="relative">
                    <input
                        ref={(input) => input?.setCustomValidity(problem)}
                        dir="ltr"
                        inputMode={decimals === 0 ? 'numeric' : 'decimal'}
                        autoComplete="off"
                        className={`${inputStyle} in-[[dir=ltr]]:pe-14 in-[[dir=rtl]]:ps-14 tabular-nums`}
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
                            setTyped(event.target.value);
                            onChange(parseAmount(event.target.value, decimals) ?? null);
                        }}
                        onBlur={() => {
                            setFocused(false);
                            if (!unclear) setTyped(null);
                        }}
                        {...control}
                    />
                    <span className="pointer-events-none absolute inset-e-3 top-3 text-muted">
                        {currencySymbol(language, shop)}
                    </span>
                </div>
            )}
        </Field>
    );
}
