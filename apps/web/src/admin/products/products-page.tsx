import { Link, useLoaderData, useNavigate } from 'react-router';
import { Badge } from '../../shared/badge.tsx';
import { buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon, type IconName } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { Picture } from '../../shared/picture.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { Row } from '../rows.tsx';
import { ScanButton } from '../scan/scanner.tsx';
import { SearchField } from '../search-field.tsx';
import { useIsMain } from '../user.ts';
import { Left } from './left.tsx';
import { findScanned, loadProducts, searchProducts, type ListedProduct, type loadProductsPage } from './load.ts';

function ProductRow({ id, name, price, picture, kind, left, wholesale, variant }: Readonly<ListedProduct>) {
    const translate = useTranslate();
    const isMain = useIsMain();
    const start = <Picture path={picture} alt="" use="thumb" />;
    if (price === null) {
        const link = isMain && { to: `/services/${String(id)}` };
        return <Row {...link} start={start} title={<bdi>{name}</bdi>} detail={translate('service')} />;
    }
    return (
        <Row
            to={`/products/${String(id)}`}
            start={start}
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
                    {kind === 'hidden' && <Badge>{translate('item.hidden')}</Badge>}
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
            <LongRows key={typed} first={products} loadAfter={(before) => searchProducts(typed, before)}>
                {(product) => <ProductRow key={product.id} {...product} />}
            </LongRows>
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

interface PageLinkProps {
    readonly to: string;
    readonly icon: IconName;
    readonly children: string;
}

function PageLink({ to, icon, children }: PageLinkProps) {
    return (
        <Link to={to} className="inline-flex min-h-12 items-center gap-2 font-medium text-accent">
            <Icon name={icon} />
            {children}
        </Link>
    );
}

interface AddLinkProps {
    readonly to: string;
    readonly name: string;
    readonly text: string;
    readonly kind: 'plain' | 'primary';
}

function AddLink({ to, name, text, kind }: AddLinkProps) {
    return (
        <Link to={to} aria-label={name} className={`${buttonStyle(kind)} gap-1! px-3! max-[25rem]:px-2!`}>
            <Icon name="plus" className="size-5.5 max-[25rem]:size-4" />
            {text}
        </Link>
    );
}

export function ProductsPage() {
    const translate = useTranslate();
    const isMain = useIsMain();
    const navigate = useNavigate();
    const { typed, products } = useLoaderData<typeof loadProductsPage>();
    const add = isMain && (
        <div className="flex flex-none gap-2">
            <AddLink to="/services/new" name={translate('service.add')} text={translate('service')} kind="plain" />
            <AddLink to="/products/new" name={translate('item.add')} text={translate('product')} kind="primary" />
        </div>
    );
    const links = isMain && (
        <div className="flex flex-wrap gap-x-6">
            <PageLink to="/categories" icon="list">
                {translate('cats')}
            </PageLink>
            <PageLink to="/products/deleted" icon="trash">
                {translate('items.deleted')}
            </PageLink>
        </div>
    );
    return (
        <Page title={translate('nav.products')} action={add}>
            {!typed && products.length === 0 ? (
                <>
                    <PageMessage icon="box" title={translate('store.empty')}>
                        {isMain && (
                            <Link to="/products/new" className={buttonStyle('primary')}>
                                {translate('item.add')}
                            </Link>
                        )}
                    </PageMessage>
                    {links}
                </>
            ) : (
                <div className="grid gap-4">
                    <div className="flex items-center gap-3">
                        <div className="flex-1">
                            <SearchField label={translate('items.search')} searched={typed} />
                        </div>
                        <ScanButton
                            kind="icon"
                            closeText="scan.search"
                            find={findScanned}
                            onFound={(found) => {
                                if (!found) return { refused: 'scan.unknown' };
                                void navigate(`/products/${String(found.productId)}`);
                                return { finished: true };
                            }}
                        />
                    </div>
                    {links}
                    <Results />
                </div>
            )}
        </Page>
    );
}
