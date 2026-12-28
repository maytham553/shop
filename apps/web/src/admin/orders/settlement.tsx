import { useEffect, useState } from 'react';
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
import { usePauseAfter } from '../pause.ts';
import { Rows } from '../rows.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { moveOrders, type OwedOrder } from './load.ts';
import { OrderRow } from './order-row.tsx';

// Kept outside the screen, so opening an order and coming back does not select the unpaid ones again.
let keptUnselected: ReadonlySet<number> = new Set();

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

interface SettlementProps {
    readonly orders: OwedOrder[];
}

export function Settlement({ orders }: SettlementProps) {
    const translate = useTranslate();
    const { revalidate } = useRevalidator();
    const paying = useSaving();
    const undoing = useSaving();
    const busy = paying.busy || undoing.busy;
    const [unselected, setUnselected] = useState(keptUnselected);
    const [paid, setPaid] = useState<{ orders: Pick<OwedOrder, 'id' | 'version'>[]; amount: number } | null>(null);
    const [opened] = useState(orders);
    const paused = usePauseAfter(orders);
    const disabled = busy || paused;
    const selected = orders.filter(({ id }) => !unselected.has(id));
    const amount = selected.reduce((sum, { price }) => sum + price, 0);

    useEffect(() => {
        keptUnselected = unselected;
    }, [unselected]);

    function select(id: number, wanted: boolean) {
        const next = new Set(unselected);
        if (wanted) next.delete(id);
        else next.add(id);
        setUnselected(next);
    }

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
        const moved = selected.map(({ id, version }) => ({ id, version }));
        setPaid({ orders: await moveOrders('paid', moved), amount });
        window.scrollTo({ top: 0 });
    }

    async function undo() {
        if (!paid) return;
        paying.clear();
        try {
            await moveOrders('delivered', paid.orders);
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
                    <div inert={busy || (paused && orders !== opened)}>
                        <Rows>
                            {orders.map((order) => (
                                <OrderRow
                                    key={order.id}
                                    order={order}
                                    amount={order.price}
                                    before={
                                        <label className="-ms-3 grid size-12 flex-none cursor-pointer place-items-center">
                                            <input
                                                type="checkbox"
                                                aria-label={`#${String(order.id)}`}
                                                className="size-6 cursor-pointer accent-accent"
                                                checked={!unselected.has(order.id)}
                                                onChange={(event) => {
                                                    select(order.id, event.target.checked);
                                                }}
                                            />
                                        </label>
                                    }
                                />
                            ))}
                        </Rows>
                    </div>
                    <ActionBar>
                        {payError}
                        <Facts>
                            <Fact name={`${translate('settle.sum')} (${String(selected.length)})`} strong>
                                <Money amount={amount} />
                            </Fact>
                        </Facts>
                        <p className="text-sm text-muted">{translate('settle.hint')}</p>
                        <Button
                            kind="primary"
                            disabled={disabled || selected.length === 0}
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
