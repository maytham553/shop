import { useLoaderData, useLocation } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { Money } from '../../shared/money.tsx';
import { Notice } from '../../shared/notice.tsx';
import { Picture } from '../../shared/picture.tsx';
import { Card } from '../card.tsx';
import { Fact, Facts } from '../../shared/facts.tsx';
import { HistoryItem } from '../history-item.tsx';
import { Page } from '../page.tsx';
import { Row, Rows } from '../rows.tsx';
import { splitStyle } from '../../shared/split.ts';
import type { loadOrder, Order } from './load.ts';
import { StateBadge } from './state-badge.tsx';

function Lines({ lines }: Readonly<Pick<Order, 'lines'>>) {
    return (
        <Rows>
            {lines.map(({ variantId, name, label, picture, price, quantity }) => (
                <Row
                    key={variantId}
                    start={<Picture path={picture} alt="" use="thumb" />}
                    title={<bdi>{name}</bdi>}
                    detail={label && <bdi>{label}</bdi>}
                    end={
                        <>
                            <Money amount={price * quantity} className="font-semibold" />
                            {quantity > 1 && (
                                <span className="text-muted tabular-nums">
                                    {quantity} × <Money amount={price} />
                                </span>
                            )}
                        </>
                    }
                />
            ))}
        </Rows>
    );
}

function Customer({ phone, place }: Readonly<Pick<Order, 'phone' | 'place'>>) {
    const translate = useTranslate();
    return (
        <section className="grid gap-1">
            <h2>{translate('order.customer')}</h2>
            <div>
                <a
                    href={`tel:${phone ?? ''}`}
                    className="inline-flex min-h-12 items-center font-medium text-accent tabular-nums"
                >
                    <bdi dir="ltr">{phone}</bdi>
                </a>
            </div>
            {place && (
                <p className="wrap-anywhere whitespace-pre-line">
                    <bdi>{place}</bdi>
                </p>
            )}
        </section>
    );
}

function Amounts({ kind, goods, discount, deliveryFee, total, cost, profit }: Readonly<Order>) {
    const translate = useTranslate();
    return (
        <Card>
            <Facts>
                {(kind === 'delivery' || discount > 0) && (
                    <Fact name={translate('goods')}>
                        <Money amount={goods} />
                    </Fact>
                )}
                {discount > 0 && (
                    <Fact name={translate('order.discount')}>
                        <Money amount={discount} />
                    </Fact>
                )}
                {kind === 'delivery' && (
                    <Fact name={translate('delivery')}>
                        <Money amount={deliveryFee} />
                    </Fact>
                )}
                <Fact name={translate('total')} strong>
                    <Money amount={total} />
                </Fact>
            </Facts>
            {cost !== undefined && profit !== undefined && (
                <div className="border-t border-line pt-2.5">
                    <Facts>
                        <Fact name={translate('cost')}>
                            <Money amount={cost} />
                        </Fact>
                        <Fact name={translate('profit')}>
                            <Money amount={profit} />
                        </Fact>
                    </Facts>
                </div>
            )}
        </Card>
    );
}

export function OrderPage() {
    const translate = useTranslate();
    const order = useLoaderData<typeof loadOrder>();
    const { state: opened } = useLocation() as { state: { repeated?: boolean } | null };
    const isDirect = order.kind === 'direct';
    return (
        <Page
            title={translate('order.n', { n: `#${String(order.id)}` })}
            back="/orders"
            action={<StateBadge state={order.state} />}
        >
            {opened?.repeated && <Notice icon="info">{translate('order.link.used')}</Notice>}
            <div className={splitStyle}>
                <div className="grid content-start gap-8">
                    <Lines lines={order.lines} />
                    {!isDirect && <Customer phone={order.phone} place={order.place} />}
                </div>
                <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
                    <Amounts {...order} />
                </div>
                <section className="grid content-start gap-3">
                    <h2>{translate('history')}</h2>
                    <Rows>
                        {order.history.map(({ id, by, at }) => (
                            <HistoryItem key={id} by={by} at={at}>
                                {translate(isDirect ? 'order.direct' : 'log.created')}
                            </HistoryItem>
                        ))}
                    </Rows>
                </section>
            </div>
        </Page>
    );
}
