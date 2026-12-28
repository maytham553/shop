import { useState } from 'react';
import { Link } from 'react-router';
import { Card } from '../admin/card.tsx';
import { ConfirmDialog } from '../admin/confirm-dialog.tsx';
import { Page } from '../admin/page.tsx';
import { Row, Rows } from '../admin/rows.tsx';
import { Badge } from '../shared/badge.tsx';
import { Button, buttonStyle } from '../shared/button.tsx';
import { useLocale, useShop, useTranslate } from '../shared/context.tsx';
import { DateTime } from '../shared/date-time.tsx';
import { Icon } from '../shared/icon.tsx';
import { formatMoney, Money } from '../shared/money.tsx';
import { Notice } from '../shared/notice.tsx';

const hour = 3_600_000;
const orders = [
    { number: '#1042', place: 'الكرادة، شارع 62', total: 96_000, age: 0 },
    { number: '#1041', place: 'Karrada, street 62, near the pharmacy, call before arriving', total: 416_500, age: 24 },
    { number: '#1039', place: 'زيونة، شارع الربيعي', total: 54_000, age: 96 },
].map(({ age, ...order }) => ({ ...order, at: new Date(Date.now() - age * hour).toISOString() }));

export function OrdersPage() {
    const translate = useTranslate();
    return (
        <Page
            title={translate('nav.orders')}
            action={
                <Link to="/order" className={buttonStyle('primary')}>
                    <Icon name="plus" />
                    {translate('order.new')}
                </Link>
            }
        >
            <Rows>
                {orders.map(({ number, place, total, at }) => (
                    <Row
                        key={number}
                        to="/order"
                        title={<bdi>{number}</bdi>}
                        detail={<bdi>{place}</bdi>}
                        end={
                            <>
                                <Money amount={total} className="font-semibold" />
                                <span className="text-sm text-muted">
                                    <DateTime at={at} />
                                </span>
                            </>
                        }
                    />
                ))}
            </Rows>
            <Rows>
                <Row title={translate('status.new')} end={<Badge tone="accent">{translate('status.new')}</Badge>} />
                <Row title={translate('status.out')} end={<Badge tone="warn">{translate('status.out')}</Badge>} />
                <Row title={translate('status.paid')} end={<Badge tone="ok">{translate('status.paid')}</Badge>} />
                <Row title={translate('store.out')} end={<Badge tone="danger">{translate('store.out')}</Badge>} />
                <Row title={translate('status.cancelled')} end={<Badge>{translate('status.cancelled')}</Badge>} />
                <Row to="/pictures" title={translate('item.pictures')} end={<Icon name="go" />} />
                <Row to="/broken" title={translate('error.title')} end={<Icon name="go" />} />
                <Row to="/no-such-page" title={translate('missing.title')} end={<Icon name="go" />} />
            </Rows>
        </Page>
    );
}

export function OrderPage() {
    const { language, translate } = useLocale();
    const shop = useShop();
    const [confirming, setConfirming] = useState(false);
    const [cancelled, setCancelled] = useState(false);
    const amount = (value: number) => formatMoney(value, language, shop);
    return (
        <Page
            title={translate('order.n', { n: '#1042' })}
            back="/"
            action={<Badge tone="accent">{translate('status.new')}</Badge>}
            narrow
        >
            {cancelled && (
                <Notice tone="ok" icon="check">
                    {translate('status.cancelled')}
                </Notice>
            )}
            <Card>
                <h2>{translate('history')}</h2>
                <p>{translate('log.price', { m_a: amount(80_000), m_b: amount(85_000) })}</p>
            </Card>
            <div className="grid gap-3">
                <Button kind="primary">{translate('order.to.out')}</Button>
                <Button>
                    <Icon name="edit" />
                    {translate('edit')}
                </Button>
                <Button
                    kind="danger"
                    onClick={() => {
                        setConfirming(true);
                    }}
                >
                    {translate('order.cancel')}
                </Button>
                <Button disabled>{translate('store.out')}</Button>
            </div>
            {confirming && (
                <ConfirmDialog
                    title={translate('order.cancel.title', { n: '#1042' })}
                    body={translate('order.cancel.body')}
                    confirm={translate('order.cancel')}
                    onConfirm={() => {
                        setCancelled(true);
                    }}
                    onClose={() => {
                        setConfirming(false);
                    }}
                />
            )}
        </Page>
    );
}
