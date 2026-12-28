import { memo, useCallback, useEffect, useState } from 'react';
import { useRevalidator } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { ApiError } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Fact, Facts } from '../../shared/facts.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { Notice } from '../../shared/notice.tsx';
import type { TextKey } from '../../shared/locale.ts';
import { PageMessage } from '../../shared/page-message.tsx';
import { LongRows } from '../long-rows.tsx';
import { usePauseAfter } from '../pause.ts';
import { ErrorNotice, useSaving } from '../saving.tsx';
import {
    getUnselected,
    keepUnselected,
    loadOrders,
    payOwed,
    undoPayment,
    type ListedOrder,
    type Owed,
} from './load.ts';
import { OrderRow } from './order-row.tsx';

function isOrderChanged(error: unknown) {
    return error instanceof ApiError && error.code === 'order_changed';
}

interface MoveErrorProps {
    readonly error: unknown;
    readonly changed: TextKey;
}

function MoveError({ error, changed }: MoveErrorProps) {
    const translate = useTranslate();
    if (!isOrderChanged(error)) return <ErrorNotice error={error} />;
    return <Notice tone="danger">{translate(changed)}</Notice>;
}

interface OwedRowProps {
    readonly order: ListedOrder;
    readonly selected: boolean;
    readonly onSelect: (order: ListedOrder, wanted: boolean) => void;
}

const OwedRow = memo(function OwedRow({ order, selected, onSelect }: OwedRowProps) {
    return (
        <OrderRow
            order={order}
            amount={order.price}
            before={
                <label className="-ms-3 grid size-12 flex-none cursor-pointer place-items-center">
                    <input
                        type="checkbox"
                        aria-label={`#${String(order.id)}`}
                        className="size-6 cursor-pointer accent-accent"
                        checked={selected}
                        onChange={(event) => {
                            onSelect(order, event.target.checked);
                        }}
                    />
                </label>
            }
        />
    );
});

interface SettlementProps {
    readonly orders: ListedOrder[];
    readonly owed: Owed;
}

export function Settlement({ orders, owed }: SettlementProps) {
    const translate = useTranslate();
    const { revalidate } = useRevalidator();
    const paying = useSaving();
    const undoing = useSaving();
    const busy = paying.busy || undoing.busy;
    const [unselected, setUnselected] = useState(getUnselected);
    const [paid, setPaid] = useState<Awaited<ReturnType<typeof payOwed>> | null>(null);
    const [opened] = useState(owed);
    const paused = usePauseAfter(owed);
    const disabled = busy || paused;
    const unpaid = [...unselected].filter(([id]) => !owed.gone.has(id));
    const count = owed.count - unpaid.length;
    const amount = unpaid.reduce((sum, [, price]) => sum - price, owed.amount);

    useEffect(() => {
        keepUnselected(unselected);
    }, [unselected]);

    const select = useCallback(({ id, price }: ListedOrder, wanted: boolean) => {
        setUnselected((current) => {
            const next = new Map(current);
            if (wanted) next.delete(id);
            else next.set(id, price);
            return next;
        });
    }, []);

    async function move(work: () => Promise<void>) {
        try {
            await work();
        } catch (error) {
            if (error instanceof ApiError) await revalidate();
            throw error;
        }
        await revalidate();
    }

    async function pay() {
        setPaid(null);
        undoing.clear();
        setPaid(await payOwed(owed.proof, [...unselected.keys()]));
        window.scrollTo({ top: 0 });
    }

    async function undo() {
        if (!paid) return;
        paying.clear();
        try {
            await undoPayment(paid.id);
        } catch (error) {
            if (isOrderChanged(error)) setPaid(null);
            throw error;
        }
        setPaid(null);
    }

    const payError = <MoveError error={paying.error} changed="settle.changed" />;

    return (
        <>
            <MoveError error={undoing.error} changed="settle.undo.changed" />
            {paid && (
                <Notice tone="ok" icon="check">
                    <p role="status">
                        {translate('settle.done')} <Money amount={paid.amount} className="font-semibold" />
                    </p>
                    <Button disabled={disabled} onClick={() => void undoing.run(() => move(undo))}>
                        <Icon name="undo" />
                        {translate('undo')}
                    </Button>
                </Notice>
            )}
            {orders.length > 0 ? (
                <>
                    <div inert={busy || (paused && owed !== opened)}>
                        <LongRows first={orders} loadAfter={(before) => loadOrders('delivered', before)}>
                            {(order) => (
                                <OwedRow
                                    key={order.id}
                                    order={order}
                                    selected={!unselected.has(order.id)}
                                    onSelect={select}
                                />
                            )}
                        </LongRows>
                    </div>
                    <ActionBar alwaysInView>
                        {payError}
                        <Facts>
                            <Fact name={`${translate('settle.sum')} (${String(count)})`} strong>
                                <Money amount={amount} />
                            </Fact>
                        </Facts>
                        <p className="text-sm text-muted">{translate('settle.hint')}</p>
                        <Button
                            kind="primary"
                            disabled={disabled || count === 0}
                            onClick={() => void paying.run(() => move(pay))}
                        >
                            {translate('status.paid')}
                        </Button>
                    </ActionBar>
                </>
            ) : (
                <>
                    {payError}
                    <PageMessage icon="check" title={translate('settle.none')} />
                </>
            )}
        </>
    );
}
