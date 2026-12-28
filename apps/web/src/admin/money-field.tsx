import { useState } from 'react';
import { useLocale, useShop } from '../shared/context.tsx';
import { currencySymbol } from '../shared/money.tsx';
import { amountText, cleanAmountText, parseAmount } from './amount-text.ts';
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
                        inputMode={decimals === 0 ? 'numeric' : 'decimal'}
                        autoComplete="off"
                        className={`${inputStyle} pe-14 tabular-nums`}
                        value={text}
                        onChange={(event) => {
                            const next = cleanAmountText(event.target.value, decimals);
                            if (next === null) return;
                            setTyped(next);
                            onChange(parseAmount(next, decimals));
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
