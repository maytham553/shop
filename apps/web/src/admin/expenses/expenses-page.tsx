import { useState } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useShop, useTranslate } from '../../shared/context.tsx';
import { dayAndTime, DateTime } from '../../shared/date-time.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { ConfirmDialog } from '../confirm-dialog.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { Row } from '../rows.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { ExpenseForm } from './expense-form.tsx';
import { loadExpenses, type Expense } from './load.ts';

interface ExpenseRowProps {
    readonly expense: Expense;
    readonly today: string;
    readonly disabled: boolean;
    readonly onCancel: () => void;
}

function ExpenseRow({ expense, today, disabled, onCancel }: ExpenseRowProps) {
    const translate = useTranslate();
    const { amount, reason, paidOn, by, cancelledAt, cancelledBy } = expense;
    const details = (
        <div className="text-sm">
            <bdi className="tabular-nums">{paidOn === today ? translate('rep.today') : paidOn}</bdi> · <bdi>{by}</bdi>
            {cancelledAt && (
                <div>
                    <span className="font-semibold">{translate('exp.off')}</span> · <bdi>{cancelledBy}</bdi> ·{' '}
                    <DateTime at={cancelledAt} />
                </div>
            )}
        </div>
    );
    if (cancelledAt) {
        return (
            <Row
                title={
                    <s className="font-normal text-muted">
                        <bdi>{reason}</bdi>
                    </s>
                }
                detail={details}
                end={
                    <s className="text-muted">
                        <Money amount={amount} />
                    </s>
                }
            />
        );
    }
    return (
        <Row
            title={<bdi>{reason}</bdi>}
            detail={details}
            end={<Money amount={amount} className="font-semibold" />}
            action={
                <div className="-me-3 text-muted">
                    <Button
                        kind="icon"
                        aria-label={translate('exp.cancel')}
                        title={translate('exp.cancel')}
                        disabled={disabled}
                        onClick={onCancel}
                    >
                        <Icon name="close" />
                    </Button>
                </div>
            }
        />
    );
}

export function ExpensesPage() {
    const translate = useTranslate();
    const { timeZone } = useShop();
    const { revalidate } = useRevalidator();
    const first = useLoaderData<typeof loadExpenses>();
    const cancelling = useSaving();
    const [code, setCode] = useState(() => crypto.randomUUID());
    const [asked, setAsked] = useState<Expense | null>(null);
    const [cancelled, setCancelled] = useState<Record<number, Expense>>({});
    const today = dayAndTime(new Date(), timeZone).day;

    async function cancel(id: number) {
        const response = await api.api.main.expenses[':id'].cancel.$post({ param: { id: String(id) } });
        const { expense } = await response.json();
        setCancelled((current) => ({ ...current, [id]: expense }));
    }

    return (
        <Page title={translate('exp')} back="/reports" narrow>
            <ExpenseForm
                key={code}
                code={code}
                today={today}
                onSaved={async () => {
                    await revalidate();
                    setCode(crypto.randomUUID());
                }}
            />
            <ErrorNotice error={cancelling.error} />
            {first.length === 0 ? (
                <PageMessage icon="list" title={translate('exp.none')} />
            ) : (
                <LongRows first={first} loadAfter={loadExpenses}>
                    {(row) => (
                        <ExpenseRow
                            key={row.id}
                            expense={cancelled[row.id] ?? row}
                            today={today}
                            disabled={cancelling.busy}
                            onCancel={() => {
                                setAsked(row);
                            }}
                        />
                    )}
                </LongRows>
            )}
            {asked && (
                <ConfirmDialog
                    title={translate('exp.cancel.title')}
                    body={
                        <>
                            <bdi>{asked.reason}</bdi> · <Money amount={asked.amount} /> · <bdi>{asked.paidOn}</bdi>
                        </>
                    }
                    confirm={translate('exp.cancel')}
                    onConfirm={() => void cancelling.run(() => cancel(asked.id))}
                    onClose={() => {
                        setAsked(null);
                    }}
                />
            )}
        </Page>
    );
}
