import { useLoaderData, useLocation } from 'react-router';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { formatMoney, Money } from '../../shared/money.tsx';
import { Notice } from '../../shared/notice.tsx';
import { Picture } from '../../shared/picture.tsx';
import { Card } from '../card.tsx';
import { Fact, Facts } from '../../shared/facts.tsx';
import { HistoryItem } from '../history-item.tsx';
import { Page } from '../page.tsx';
import { Row, Rows } from '../rows.tsx';
import { splitStyle } from '../../shared/split.ts';
import type { loadOrder, Order } from './load.ts';
import { OrderActions } from './order-actions.tsx';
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

interface ChangeTextProps extends Readonly<Omit<Order['history'][number], 'id' | 'by' | 'at'>> {
    readonly isDirect: boolean;
}

function ChangeText({ kind, oldPrice, newPrice, isDirect }: ChangeTextProps) {
    const { language, translate } = useLocale();
    const shop = useShop();
    if (kind === 'created') return translate(isDirect ? 'order.direct' : 'log.created');
    if (kind === 'unpaid') return translate('log.unpaid');
    if (kind !== 'edited') return translate(`status.${kind}`);
    if (oldPrice === null || newPrice === null) return translate('log.edited');
    return translate('log.final', {
        m_a: formatMoney(oldPrice, language, shop),
        m_b: formatMoney(newPrice, language, shop),
    });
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
                <div className="grid content-start gap-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
                    <Amounts {...order} />
                    <OrderActions order={order} />
                </div>
                <section className="grid content-start gap-3">
                    <h2>{translate('history')}</h2>
                    <Rows>
                        {order.history.map((change) => (
                            <HistoryItem key={change.id} by={change.by} at={change.at}>
                                <ChangeText {...change} isDirect={isDirect} />
                            </HistoryItem>
                        ))}
                    </Rows>
                </section>
            </div>
        </Page>
    );
}
