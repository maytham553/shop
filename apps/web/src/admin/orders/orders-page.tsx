import { orderStates, type OrderState } from '@shop/contracts';
import { Link, useLoaderData } from 'react-router';
import { buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { SearchField } from '../search-field.tsx';
import { useIsMain } from '../user.ts';
import { loadOrders, searchOrders, type loadOrdersPage } from './load.ts';
import { OrderRow } from './order-row.tsx';
import { Settlement } from './settlement.tsx';

const waitingStates: OrderState[] = ['new', 'out', 'delivered'];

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
    const { typed, orders } = useLoaderData<typeof loadOrdersPage>();
    if (orders.length > 0) {
        return (
            <LongRows key={typed} first={orders} loadAfter={(before) => searchOrders(typed, before)}>
                {(order) => <OrderRow key={order.id} order={order} amount={order.total} searched />}
            </LongRows>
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
                {(order) => <OrderRow key={order.id} order={order} amount={order.total} />}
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
    const { typed, orders, owed } = useLoaderData<typeof loadOrdersPage>();
    return (
        <Page
            title={translate('nav.orders')}
            action={
                <Link to="/new" className={buttonStyle(owed ? 'plain' : 'primary')}>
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
                        {owed ? <Settlement orders={orders} owed={owed} /> : <OrdersInState />}
                    </>
                )}
            </div>
        </Page>
    );
}
