import { Link, useLoaderData } from 'react-router';
import { lowStock } from '@shop/contracts';
import { Badge } from '../../shared/badge.tsx';
import { buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { Picture } from '../../shared/picture.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { Row, Rows } from '../rows.tsx';
import { SearchField } from '../search-field.tsx';
import { useIsMain } from '../user.ts';
import { loadProducts, type ListedProduct, type loadProductsPage } from './load.ts';

interface LeftProps {
    readonly left: number;
}

function Left({ left }: LeftProps) {
    const translate = useTranslate();
    if (left === 0) return <Badge tone="danger">{translate('store.out')}</Badge>;
    const text = translate('left', { n: left });
    return left <= lowStock ? <Badge tone="warn">{text}</Badge> : <span className="text-sm text-muted">{text}</span>;
}

function ProductRow({ id, name, price, picture, left, wholesale, variant }: Readonly<ListedProduct>) {
    const translate = useTranslate();
    return (
        <Row
            to={`/products/${String(id)}`}
            start={<Picture path={picture} alt="" use="thumb" />}
            title={<bdi>{name}</bdi>}
            detail={
                <>
                    {variant && <bdi>{variant.label}</bdi>}
                    {typeof wholesale === 'number' && (
                        <div className="text-sm">
                            {translate('wholesale')}: <Money amount={wholesale} />
                        </div>
                    )}
                </>
            }
            end={
                <>
                    <Money amount={price} className="font-semibold" />
                    <Left left={left} />
                </>
            }
        />
    );
}

function Results() {
    const translate = useTranslate();
    const { typed, products } = useLoaderData<typeof loadProductsPage>();
    if (!typed) {
        return (
            <LongRows first={products} loadAfter={loadProducts}>
                {(product) => <ProductRow key={product.id} {...product} />}
            </LongRows>
        );
    }
    if (products.length > 0) {
        return (
            <Rows>
                {products.map((product) => (
                    <ProductRow key={product.id} {...product} />
                ))}
            </Rows>
        );
    }
    return (
        <PageMessage icon="search" title={translate('store.none')} body={translate('store.none.body')}>
            <Link to="/products" className={buttonStyle()}>
                {translate('store.all')}
            </Link>
        </PageMessage>
    );
}

export function ProductsPage() {
    const translate = useTranslate();
    const isMain = useIsMain();
    const { typed, products } = useLoaderData<typeof loadProductsPage>();
    const add = isMain && (
        <Link to="/products/new" className={buttonStyle('primary')}>
            <Icon name="plus" />
            {translate('item.add')}
        </Link>
    );
    return (
        <Page title={translate('nav.products')} action={add}>
            {!typed && products.length === 0 ? (
                <PageMessage icon="box" title={translate('store.empty')}>
                    {add}
                </PageMessage>
            ) : (
                <div className="grid gap-4">
                    <SearchField label={translate('items.search')} searched={typed} />
                    <Results />
                </div>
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
