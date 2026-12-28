import type { OrderState } from '@shop/contracts';
import { useState } from 'react';
import { Link, useRevalidator } from 'react-router';
import { ApiError } from '../../shared/api.ts';
import { Button, buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { ConfirmDialog } from '../confirm-dialog.tsx';
import { usePauseAfter } from '../pause.ts';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { changeState, type Order } from './load.ts';

interface OrderActionsProps {
    readonly order: Order;
}

export function OrderActions({ order }: OrderActionsProps) {
    const translate = useTranslate();
    const { revalidate } = useRevalidator();
    const saving = useSaving();
    const [confirming, setConfirming] = useState(false);
    const { id, version, state, steps, editable } = order;
    const paused = usePauseAfter(version);
    const disabled = saving.busy || paused;

    async function change(state: OrderState) {
        try {
            await changeState(order, state);
        } catch (error) {
            if (error instanceof ApiError) await revalidate();
            throw error;
        }
        await revalidate();
    }

    return (
        <div className="grid gap-3 empty:hidden">
            <ErrorNotice error={saving.error} />
            {steps.includes('out') && (
                <Button kind="primary" disabled={disabled} onClick={() => void saving.run(() => change('out'))}>
                    {translate('order.to.out')}
                </Button>
            )}
            {steps.includes('paid') && (
                <Button kind="primary" disabled={disabled} onClick={() => void saving.run(() => change('paid'))}>
                    {translate('status.paid')}
                </Button>
            )}
            {state === 'paid' && steps.includes('delivered') && (
                <Button disabled={disabled} onClick={() => void saving.run(() => change('delivered'))}>
                    <Icon name="undo" />
                    {translate('order.unpaid')}
                </Button>
            )}
            {state === 'out' && steps.includes('delivered') && (
                <Button kind="primary" disabled={disabled} onClick={() => void saving.run(() => change('delivered'))}>
                    {translate('order.to.done')}
                </Button>
            )}
            {state !== 'cancelled' && (
                <Link to={`/orders/${String(id)}/invoice`} className={buttonStyle()}>
                    <Icon name="print" />
                    {translate('invoice')}
                </Link>
            )}
            {editable && (
                <Link to={`/orders/${String(id)}/edit`} className={buttonStyle()}>
                    <Icon name="edit" />
                    {translate('edit')}
                </Link>
            )}
            {steps.includes('cancelled') && (
                <Button
                    kind="danger"
                    disabled={disabled}
                    onClick={() => {
                        setConfirming(true);
                    }}
                >
                    {translate('order.cancel')}
                </Button>
            )}
            {confirming && (
                <ConfirmDialog
                    title={translate('order.cancel.title', { n: `#${String(id)}` })}
                    body={translate('order.cancel.body')}
                    confirm={translate('order.cancel')}
                    onConfirm={() => void saving.run(() => change('cancelled'))}
                    onClose={() => {
                        setConfirming(false);
                    }}
                />
            )}
        </div>
    );
}
