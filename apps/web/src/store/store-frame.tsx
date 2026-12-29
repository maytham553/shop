import { listingAddress, listingQuery, productLimits, type Listing, type Shop } from '@shop/contracts';
import type { ReactNode } from 'react';
import { buttonStyle } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import { Picture } from '../shared/picture.tsx';

const width = 'mx-auto w-full max-w-296 px-4 md:px-8';

interface SearchFormProps {
    readonly listing: Listing;
}

function SearchForm({ listing }: SearchFormProps) {
    const translate = useTranslate();
    const filters = { ...listing, q: undefined, before: undefined };
    const label = translate(listing.category ? 'store.search.in' : 'store.search');
    return (
        <form action="/" role="search" className="relative flex-1">
            <Icon name="search" className="absolute inset-s-3 top-3.25 size-5.5 text-muted" />
            <input
                type="search"
                name="q"
                aria-label={label}
                placeholder={label}
                autoComplete="off"
                maxLength={productLimits.search}
                defaultValue={listing.q ?? ''}
                className={`min-h-12 w-full rounded-md border border-edge bg-paper ps-11 ${listing.q ? 'pe-12 [&::-webkit-search-cancel-button]:hidden' : 'pe-3'} placeholder:text-muted`}
            />
            {Object.entries(listingQuery(filters)).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
            ))}
            {listing.q && (
                <a
                    href={listingAddress(filters)}
                    aria-label={translate('search.clear')}
                    title={translate('search.clear')}
                    className={`absolute inset-e-0 top-0 ${buttonStyle('icon')}`}
                >
                    <Icon name="close" />
                </a>
            )}
        </form>
    );
}

interface StoreFrameProps {
    readonly shop: Pick<Shop, 'name' | 'logo'>;
    readonly back?: boolean;
    readonly listing?: Listing;
    readonly heading?: string | undefined;
    readonly children: ReactNode;
}

export function StoreFrame({ shop, back = false, listing, heading, children }: StoreFrameProps) {
    const translate = useTranslate();
    const home = (
        <a href="/" className="flex min-h-12 items-center wrap-anywhere">
            {shop.logo ? <Picture path={shop.logo} alt={shop.name} use="logo" /> : <bdi>{shop.name}</bdi>}
        </a>
    );
    return (
        <div className="flex min-h-dvh flex-col">
            <header className="sticky top-0 z-5 border-b border-line bg-page">
                <div className={`flex min-h-15 items-center gap-3 py-1.5 ${width}`}>
                    {back && (
                        <a
                            id="back"
                            href="/"
                            aria-label={translate('back')}
                            title={translate('back')}
                            className={`-ms-3 ${buttonStyle('icon')}`}
                        >
                            <Icon name="back" />
                        </a>
                    )}
                    {back || heading ? (
                        <div className="text-lg font-semibold">{home}</div>
                    ) : (
                        <h1 className="text-lg">{home}</h1>
                    )}
                    {listing && (
                        <div className="mx-auto hidden max-w-lg flex-1 md:flex">
                            <SearchForm listing={listing} />
                        </div>
                    )}
                    <a
                        href="/cart"
                        title={translate('cart.title')}
                        className={`relative ms-auto -me-3 md:me-0 ${listing ? 'md:ms-0' : ''} ${buttonStyle('icon')}`}
                    >
                        <Icon name="cart" />
                        <span className="sr-only">{translate('cart.title')}</span>
                        <span
                            id="cart-count"
                            hidden
                            className="absolute inset-e-0 top-px h-5.25 min-w-5.25 rounded-full bg-accent px-1.25 text-[0.8125rem] leading-5.25 font-semibold text-on-accent"
                        />
                    </a>
                </div>
            </header>
            <main className={`flex flex-1 flex-col gap-4 pt-4 pb-10 md:pt-8 ${width}`}>
                {listing && (
                    <div className="flex md:hidden">
                        <SearchForm listing={listing} />
                    </div>
                )}
                {heading && (
                    <h1 className="sr-only">
                        <bdi>{heading}</bdi>
                    </h1>
                )}
                {children}
            </main>
        </div>
    );
}
