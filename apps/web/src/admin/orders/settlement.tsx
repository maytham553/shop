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
import { PageMessage } from '../../shared/page-message.tsx';
import { usePauseAfter } from '../pause.ts';
import { Rows } from '../rows.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { moveOrders, type OwedOrder } from './load.ts';
import { OrderRow } from './order-row.tsx';

const none: ReadonlySet<number> = new Set();

// Kept outside the screen, so opening an order and coming back does not select the unpaid ones again.
let keptUnselected = none;

function isOrderChanged(error: unknown) {
    return error instanceof ApiError && error.code === 'order_changed';
}

interface SettlementProps {
    readonly orders: OwedOrder[];
}

export function Settlement({ orders }: SettlementProps) {
    const translate = useTranslate();
    const { revalidate } = useRevalidator();
    const saving = useSaving();
    const [unselected, setUnselected] = useState(keptUnselected);
    const [paid, setPaid] = useState<{ orders: Pick<OwedOrder, 'id' | 'version'>[]; amount: number } | null>(null);
    const [opened] = useState(orders);
    const paused = usePauseAfter(orders);
    const disabled = saving.busy || paused;
    const selected = orders.filter(({ id }) => !unselected.has(id));
    const amount = selected.reduce((sum, { price }) => sum + price, 0);

    useEffect(() => {
        keptUnselected = paid ? none : unselected;
    }, [paid, unselected]);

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
            if (isOrderChanged(error)) setPaid(null);
            if (error instanceof ApiError) await revalidate();
            throw error;
        }
        await revalidate();
    }

    async function pay() {
        const moved = selected.map(({ id, version }) => ({ id, version }));
        setPaid({ orders: await moveOrders('paid', moved), amount });
        window.scrollTo({ top: 0 });
    }

    async function undo() {
        if (!paid) return;
        await moveOrders('delivered', paid.orders);
        setPaid(null);
    }

    const error = isOrderChanged(saving.error) ? (
        <Notice tone="danger">{translate('settle.changed')}</Notice>
    ) : (
        <ErrorNotice error={saving.error} />
    );

    return (
        <>
            {paid && (
                <Notice tone="ok" icon="check">
                    <p role="status">
                        {translate('settle.done')} <Money amount={paid.amount} className="font-semibold" />
                    </p>
                    <Button disabled={disabled} onClick={() => void saving.run(() => move(undo))}>
                        <Icon name="undo" />
                        {translate('undo')}
                    </Button>
                </Notice>
            )}
            {orders.length > 0 ? (
                <>
                    <div inert={saving.busy || (paused && orders !== opened)}>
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
                        {error}
                        <Facts>
                            <Fact name={`${translate('settle.sum')} (${String(selected.length)})`} strong>
                                <Money amount={amount} />
                            </Fact>
                        </Facts>
                        <p className="text-sm text-muted">{translate('settle.hint')}</p>
                        <Button
                            kind="primary"
                            disabled={disabled || selected.length === 0}
                            onClick={() => void saving.run(() => move(pay))}
                        >
                            {translate('status.paid')}
                        </Button>
                    </ActionBar>
                </>
            ) : (
                <>
                    {error}
                    <PageMessage icon="check" title={translate('settle.none')} />
                </>
            )}
        </>
    );
}
