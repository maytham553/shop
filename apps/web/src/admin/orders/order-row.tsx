import type { ReactNode } from 'react';
import { useTranslate } from '../../shared/context.tsx';
import { DateTime } from '../../shared/date-time.tsx';
import { Money } from '../../shared/money.tsx';
import { Row } from '../rows.tsx';
import type { ListedOrder } from './load.ts';
import { StateBadge } from './state-badge.tsx';

interface OrderRowProps {
    readonly order: Omit<ListedOrder, 'total'>;
    readonly amount: number;
    readonly before?: ReactNode;
    readonly searched?: boolean;
}

export function OrderRow({ order, amount, before, searched = false }: OrderRowProps) {
    const translate = useTranslate();
    const { id, kind, state, phone, place, at } = order;
    const customer =
        searched || !place ? (
            <bdi dir="ltr">{phone}</bdi>
        ) : (
            <span className="line-clamp-2 pb-0.5">
                <bdi>{place}</bdi>
            </span>
        );
    return (
        <Row
            before={before}
            to={`/orders/${String(id)}`}
            title={<bdi dir="ltr">#{id}</bdi>}
            detail={kind === 'direct' ? translate('order.direct') : customer}
            end={
                <>
                    <Money amount={amount} className="font-semibold" />
                    {searched ? (
                        <StateBadge state={state} />
                    ) : (
                        <span className="text-sm text-muted">
                            <DateTime at={at} />
                        </span>
                    )}
                </>
            }
        />
    );
}
