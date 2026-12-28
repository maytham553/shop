import { orderStates, type OrderState } from '@shop/contracts';
import { Link, useLoaderData } from 'react-router';
import { buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { DateTime } from '../../shared/date-time.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { Row, Rows } from '../rows.tsx';
import { SearchField } from '../search-field.tsx';
import { useIsMain } from '../user.ts';
import { loadOrders, type ListedOrder, type loadOrdersPage } from './load.ts';
import { StateBadge } from './state-badge.tsx';

const waitingStates: OrderState[] = ['new', 'out', 'delivered'];

interface OrderRowProps {
    readonly order: ListedOrder;
    readonly searched?: boolean;
}

function OrderRow({ order, searched = false }: OrderRowProps) {
    const translate = useTranslate();
    const { id, kind, state, phone, place, total, at } = order;
    const customer =
        searched || !place ? (
            <bdi dir="ltr">{phone}</bdi>
        ) : (
            <span className="line-clamp-2">
                <bdi>{place}</bdi>
            </span>
        );
    return (
        <Row
            to={`/orders/${String(id)}`}
            title={<bdi dir="ltr">#{id}</bdi>}
            detail={kind === 'direct' ? translate('order.direct') : customer}
            end={
                <>
                    <Money amount={total} className="font-semibold" />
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

function Filters() {
    const translate = useTranslate();
    const { state: current, counts } = useLoaderData<typeof loadOrdersPage>();
    return (
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
            {orderStates.map((state) => (
                <Link
                    key={state}
                    to={state === 'new' ? '/orders' : `/orders?state=${state}`}
                    aria-current={state === current ? 'page' : undefined}
                    className="flex min-h-11 flex-none items-center gap-1.5 rounded-full bg-paper px-4 font-medium -outline-offset-3 aria-[current]:bg-ink aria-[current]:text-on-accent"
                >
                    {translate(`status.${state}`)}
                    {waitingStates.includes(state) && <span className="tabular-nums">{counts[state]}</span>}
                </Link>
            ))}
        </nav>
    );
}

function SearchResults() {
    const translate = useTranslate();
    const { orders } = useLoaderData<typeof loadOrdersPage>();
    if (orders.length > 0) {
        return (
            <Rows>
                {orders.map((order) => (
                    <OrderRow key={order.id} order={order} searched />
                ))}
            </Rows>
        );
    }
    return (
        <PageMessage icon="search" title={translate('orders.none')}>
            <Link to="/orders" className={buttonStyle()}>
                {translate('orders.back')}
            </Link>
        </PageMessage>
    );
}

function OrdersInState() {
    const translate = useTranslate();
    const isMain = useIsMain();
    const { state, orders, counts } = useLoaderData<typeof loadOrdersPage>();
    if (orders.length > 0) {
        return (
            <LongRows first={orders} loadAfter={(before) => loadOrders(state, before)}>
                {(order) => <OrderRow key={order.id} order={order} />}
            </LongRows>
        );
    }
    if (Object.keys(counts).length > 0) {
        return <PageMessage icon="orders" title={translate(state === 'new' ? 'orders.clear' : 'orders.none.here')} />;
    }
    return (
        <PageMessage icon="orders" title={translate('orders.empty')} body={translate('orders.empty.body')}>
            {isMain && (
                <Link to="/products/new" className={buttonStyle('primary')}>
                    <Icon name="plus" />
                    {translate('item.add')}
                </Link>
            )}
        </PageMessage>
    );
}

export function OrdersPage() {
    const translate = useTranslate();
    const { typed } = useLoaderData<typeof loadOrdersPage>();
    return (
        <Page
            title={translate('nav.orders')}
            action={
                <Link to="/new" className={buttonStyle('primary')}>
                    <Icon name="plus" />
                    {translate('order.new')}
                </Link>
            }
        >
            <div className="grid gap-4">
                <SearchField label={translate('orders.search')} searched={typed} />
                {typed ? (
                    <SearchResults />
                ) : (
                    <>
                        <Filters />
                        <OrdersInState />
                    </>
                )}
            </div>
        </Page>
    );
}
