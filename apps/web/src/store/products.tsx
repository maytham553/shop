import { listingAddress, type Listing } from '@shop/contracts';
import { Badge } from '../shared/badge.tsx';
import { buttonStyle } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Money } from '../shared/money.tsx';
import { Notice } from '../shared/notice.tsx';
import { PageMessage } from '../shared/page-message.tsx';
import { Picture } from '../shared/picture.tsx';
import { productAddress } from './addresses.ts';
import type { ListedProduct } from './api.ts';

const firstOnScreen = 4;

interface TileProps {
    readonly product: ListedProduct;
    readonly eager: boolean;
}

function Tile({ product: { id, name, price, picture, soldOut, variant }, eager }: TileProps) {
    const translate = useTranslate();
    return (
        <li>
            <a href={productAddress(id, variant?.id)} className="grid content-start justify-items-start gap-1">
                <div className={`mb-1.5 w-full ${soldOut ? 'opacity-45' : ''}`}>
                    <Picture path={picture} alt="" use="list" eager={eager} />
                </div>
                <bdi className="text-[0.9375rem] leading-[1.45] wrap-anywhere text-muted">{name}</bdi>
                {variant?.label && <bdi className="text-sm wrap-anywhere text-muted">{variant.label}</bdi>}
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Money amount={price} className={`text-[1.0625rem] font-semibold ${soldOut ? 'text-muted' : ''}`} />
                    {soldOut && <Badge tone="danger">{translate('store.out')}</Badge>}
                </span>
            </a>
        </li>
    );
}

interface ProductsProps {
    readonly products: ListedProduct[];
    readonly next: number | null;
    readonly listing: Listing;
    readonly categoryName: string | undefined;
}

export function Products({ products, next, listing, categoryName }: ProductsProps) {
    const translate = useTranslate();
    if (products.length === 0) {
        if (!listing.q) {
            return <PageMessage icon="shop" title={translate('store.empty')} body={translate('store.empty.body')} />;
        }
        if (categoryName) {
            return (
                <PageMessage icon="search" title={translate('store.none.in', { name: categoryName })}>
                    <a href={listingAddress({ q: listing.q })} className={buttonStyle('primary')}>
                        {translate('store.search.all')}
                    </a>
                </PageMessage>
            );
        }
        return (
            <PageMessage icon="search" title={translate('store.none')} body={translate('store.none.body')}>
                <a href="/" className={buttonStyle()}>
                    {translate('store.all')}
                </a>
            </PageMessage>
        );
    }
    return (
        <>
            <ul
                id="products"
                className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-5 md:gap-y-8 lg:grid-cols-5"
            >
                {products.map((product, index) => (
                    <Tile key={product.id} product={product} eager={index < firstOnScreen} />
                ))}
            </ul>
            {next !== null && (
                <div id="more" className="group mt-4 grid justify-items-center gap-4">
                    <div className="hidden group-data-failed:block">
                        <Notice tone="danger">{translate('error.body')}</Notice>
                    </div>
                    <a href={listingAddress({ ...listing, before: next })} className={buttonStyle()}>
                        <span className="group-data-failed:hidden">{translate('store.more')}</span>
                        <span className="hidden group-data-failed:inline">{translate('retry')}</span>
                    </a>
                </div>
            )}
        </>
    );
}
