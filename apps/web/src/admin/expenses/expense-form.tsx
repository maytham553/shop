import { firstExpenseDay, maxExpenseReason } from '@shop/contracts';
import { useState } from 'react';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useShop, useTranslate } from '../../shared/context.tsx';
import { dayAndTime } from '../../shared/date-time.tsx';
import { Field, inputStyle, TextField } from '../field.tsx';
import { MoneyField } from '../money-field.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';

interface ExpenseFormProps {
    readonly code: string;
    readonly onSaved: () => Promise<void>;
}

export function ExpenseForm({ code, onSaved }: ExpenseFormProps) {
    const translate = useTranslate();
    const { currency, timeZone } = useShop();
    const saving = useSaving();
    const [reason, setReason] = useState('');
    const [amount, setAmount] = useState<number | null>(null);
    const [chosenDay, setChosenDay] = useState<string | null>(null);
    const [refused, setRefused] = useState(false);
    const today = dayAndTime(new Date(), timeZone).day;
    const paidOn = chosenDay ?? today;
    const reasonMissing = reason.trim() === '';
    const amountMissing = amount === 0 || (refused && amount === null);

    async function save() {
        if (amount === null) throw new Error('The amount is missing');
        await api.api.main.expenses.$post({ json: { code, currency, amount, reason, paidOn } });
        await onSaved();
    }

    return (
        <form
            className="grid gap-4"
            onInvalidCapture={() => {
                setRefused(true);
            }}
            onSubmit={(event) => {
                event.preventDefault();
                void saving.run(save);
            }}
        >
            <TextField
                ref={(input) => input?.setCustomValidity(reasonMissing ? translate('exp.what.need') : '')}
                label={translate('exp.what')}
                placeholder={translate('exp.what.ph')}
                error={refused && reasonMissing ? translate('exp.what.need') : undefined}
                maxLength={maxExpenseReason}
                autoComplete="off"
                value={reason}
                onChange={(event) => {
                    setReason(event.target.value);
                }}
            />
            <div className="grid grid-cols-2 items-start gap-3">
                <MoneyField
                    label={translate('amount')}
                    required
                    error={amountMissing ? translate('exp.amount.need') : undefined}
                    value={amount}
                    onChange={setAmount}
                />
                <Field label={translate('exp.day')}>
                    {(control) => (
                        <input
                            type="date"
                            required
                            min={firstExpenseDay}
                            max={today}
                            className={`${inputStyle} min-w-0 appearance-none tabular-nums max-[22rem]:px-2`}
                            value={paidOn}
                            onChange={(event) => {
                                setChosenDay(event.target.value);
                            }}
                            {...control}
                        />
                    )}
                </Field>
            </div>
            <ErrorNotice error={saving.error} />
            <Button type="submit" kind="primary" disabled={saving.busy}>
                {translate('save')}
            </Button>
        </form>
    );
}
