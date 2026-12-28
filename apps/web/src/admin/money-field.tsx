import { useState } from 'react';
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
    const { language } = useLocale();
    const shop = useShop();
    const decimals = shop.currencyDecimals;
    const [typed, setTyped] = useState('');
    const text = parseAmount(typed, decimals) === value ? typed : amountText(value, decimals);

    return (
        <Field label={label} hint={hint} error={error}>
            {(control) => (
                <div className="relative">
                    <input
                        dir="ltr"
                        inputMode={decimals === 0 ? 'numeric' : 'decimal'}
                        autoComplete="off"
                        className={`${inputStyle} in-[[dir=ltr]]:pe-14 in-[[dir=rtl]]:ps-14 tabular-nums`}
                        value={text}
                        onChange={(event) => {
                            const amount = parseAmount(event.target.value, decimals);
                            if (amount === undefined) return;
                            setTyped(event.target.value);
                            onChange(amount);
                        }}
                        onBlur={() => {
                            setTyped(amountText(value, decimals));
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
