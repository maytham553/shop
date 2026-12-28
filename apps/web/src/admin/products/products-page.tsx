import { Link, useLoaderData } from 'react-router';
import { buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { Picture } from '../../shared/picture.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { Row } from '../rows.tsx';
import { useIsMain } from '../user.ts';
import { loadProducts } from './load.ts';

export function ProductsPage() {
    const translate = useTranslate();
    const isMain = useIsMain();
    const first = useLoaderData<typeof loadProducts>();
    const add = isMain && (
        <Link to="/products/new" className={buttonStyle('primary')}>
            <Icon name="plus" />
            {translate('item.add')}
        </Link>
    );
    return (
        <Page title={translate('nav.products')} action={add}>
            {first.length === 0 ? (
                <PageMessage icon="box" title={translate('store.empty')}>
                    {add}
                </PageMessage>
            ) : (
                <LongRows first={first} loadAfter={loadProducts}>
                    {({ id, name, price, picture }) => (
                        <Row
                            key={id}
                            to={`/products/${String(id)}`}
                            start={<Picture path={picture} alt="" use="thumb" />}
                            title={<bdi>{name}</bdi>}
                            end={<Money amount={price} className="font-semibold" />}
                        />
                    )}
                </LongRows>
            )}
            {isMain && (
                <div>
                    <Link
                        to="/products/deleted"
                        className="inline-flex min-h-12 items-center gap-2 font-medium text-accent"
                    >
                        <Icon name="trash" />
                        {translate('items.deleted')}
                    </Link>
                </div>
            )}
        </Page>
    );
}
