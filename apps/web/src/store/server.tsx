import type { RenderStore } from '@shop/api/web';
import { accentColors, listingAddress, listingSchema, mayBeIndexed, type Shop } from '@shop/contracts';
import type { ReactNode } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { buttonStyle } from '../shared/button.tsx';
import { loadLocale, type Locale } from '../shared/locale.ts';
import { PageMessage } from '../shared/page-message.tsx';
import { ShopIcon } from '../shared/shop-icon.tsx';
import { RefusedError, storeApi, type Category, type StoreApi } from './api.ts';
import { productAddress } from './addresses.ts';
import type { CartIslandData } from './cart-view.tsx';
import { Categories } from './categories.tsx';
import { HiddenHead, pictureAddress, ProductData, PublicHead, ShopData } from './head.tsx';
import { ProductIsland } from './product-island.tsx';
import { Products } from './products.tsx';
import { StoreContexts } from './store-contexts.tsx';
import { StoreFrame } from './store-frame.tsx';

interface Page {
    status: 200 | 404 | 500 | 503;
    title: string;
    head: ReactNode;
    body: ReactNode;
    template?: 'product' | 'cart';
}

interface Store {
    api: StoreApi;
    siteUrl: string;
    picturesUrl: string;
    locale: Locale;
    shop: Shop;
}

export const renderStore: RenderStore = async (request, { siteUrl, callApi, readTemplate }) => {
    const url = new URL(request.url);
    const api = storeApi(callApi);
    let shop: Shop | null = null;
    let picturesUrl = '';
    let page: Page;
    let locale = await loadLocale(request.headers.get('accept-language')?.split(/[-,;]/)[0] ?? 'en');
    try {
        ({ shop, picturesUrl } = await api.shop());
        if (shop) {
            locale = await loadLocale(shop.language);
            page = await openPage(url, { api, siteUrl, picturesUrl, locale, shop });
        } else {
            page = closedPage(locale);
        }
    } catch (error) {
        console.error(error);
        page = failedPage(url, siteUrl, locale, shop);
    }

    const template = await readTemplate(page.template ?? 'page');
    const head = renderToStaticMarkup(
        <>
            <title>{page.title}</title>
            <ShopIcon shop={shop} />
            {page.head}
        </>,
    );
    const body = renderToStaticMarkup(
        <StoreContexts locale={locale} shop={shop} picturesUrl={picturesUrl}>
            {page.body}
        </StoreContexts>,
    );
    const accent = shop ? ` style="--color-accent: ${accentColors[shop.accent]}"` : '';
    const html = template
        .replace('<html>', () => `<html lang="${locale.language}" dir="${locale.dir}"${accent}>`)
        .replace('<!--head-->', () => head)
        .replace('<!--body-->', () => body);
    return new Response(html, {
        status: page.status,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' },
    });
};

function readListing(url: URL) {
    return listingSchema.safeParse(Object.fromEntries(url.searchParams)).data;
}

async function openPage(url: URL, store: Store) {
    const productId = /^\/products\/([^/]+)$/.exec(url.pathname)?.[1];
    try {
        if (url.pathname === '/') return await productsPage(url, store);
        if (url.pathname === '/cart') return cartPage(store);
        if (productId) return await productPage(productId, url.searchParams.get('v'), store);
    } catch (error) {
        if (!(error instanceof RefusedError)) throw error;
    }
    return missingPage(store, productId ? 'product.missing' : 'missing.title');
}

async function productsPage(url: URL, { api, siteUrl, picturesUrl, locale, shop }: Store): Promise<Page> {
    const listing = readListing(url);
    if (!listing) throw new RefusedError();
    const { products, next, above, row } = await api.products(listing);
    if (listing.before && products.length === 0) throw new RefusedError();
    const isEmpty = products.length === 0 && !listing.q;
    const address = siteUrl + listingAddress(listing);
    const logo = shop.logo && pictureAddress(siteUrl, picturesUrl, shop.logo);
    const open = [...above, ...row].find(({ id }) => id === listing.category);
    const title = open ? categoryTitle(open, above, shop) : shopTitle(shop);
    return {
        status: 200,
        title: listing.q ? `${listing.q} · ${shop.name}` : title,
        head: mayBeIndexed(listing) ? (
            <>
                <PublicHead
                    title={title}
                    description={
                        open
                            ? locale.translate('store.about.category', { name: open.name, shop: shop.name })
                            : aboutShop(shop.about, locale.translate('store.about'))
                    }
                    address={address}
                    picture={open?.picture ? pictureAddress(siteUrl, picturesUrl, open.picture) : logo}
                    siteName={shop.name}
                />
                {address === `${siteUrl}/` && <ShopData name={shop.name} address={address} logo={logo} />}
            </>
        ) : (
            <HiddenHead />
        ),
        body: (
            <StoreFrame shop={shop} heading={open?.name} {...(!isEmpty && { listing })}>
                <Categories above={above} row={row} listing={listing} />
                <Products products={products} next={next} listing={listing} categoryName={open?.name} />
            </StoreFrame>
        ),
    };
}

function shopTitle({ name, about }: Shop) {
    return about ? `${name} · ${about}` : name;
}

function categoryTitle(open: Category, above: Category[], shop: Shop) {
    const parent = above.filter(({ id }) => id !== open.id).at(-1);
    return [open, ...(parent ? [parent] : []), shop].map(({ name }) => name).join(' · ');
}

function aboutShop(about: string | null, general: string) {
    if (!about) return general;
    return /[.!?؟…]$/.test(about) ? `${about} ${general}` : `${about}. ${general}`;
}

function shopDetails({ name, currency, currencyDecimals, timeZone }: Shop) {
    return { name, currency, currencyDecimals, timeZone };
}

function cartPage({ siteUrl, picturesUrl, locale: { translate }, shop }: Store): Page {
    const data: CartIslandData = {
        shop: { ...shopDetails(shop), whatsapp: shop.whatsapp, deliveryFee: shop.deliveryFee },
        picturesUrl,
        siteUrl,
    };
    return {
        status: 200,
        title: `${translate('cart.title')} · ${shop.name}`,
        head: <HiddenHead />,
        body: (
            <StoreFrame shop={shop} back>
                <div id="cart" data-island={JSON.stringify(data)} className="flex flex-1 flex-col gap-4">
                    <h1>{translate('cart.title')}</h1>
                    <noscript>{translate('cart.script')}</noscript>
                </div>
            </StoreFrame>
        ),
        template: 'cart',
    };
}

async function productPage(id: string, variantId: string | null, store: Store): Promise<Page> {
    const { api, siteUrl, picturesUrl, locale, shop } = store;
    const { product } = await api.product(id);
    const { variants } = product;
    const firstVariant =
        variants.find((variant) => String(variant.id) === variantId) ??
        variants.find(({ left }) => left > 0) ??
        variants[0];
    if (!firstVariant) throw new Error(`Product ${id} has no variants`);
    const firstColor = product.colors.find((color) => color.id === firstVariant.colorId);
    const data = {
        shop: shopDetails(shop),
        picturesUrl,
        product,
        firstVariant,
    };
    const island = renderToString(<ProductIsland locale={locale} data={data} />);
    return {
        status: 200,
        title: `${product.name} · ${shop.name}`,
        head: (
            <>
                <PublicHead
                    title={product.name}
                    description={
                        product.description ??
                        locale.translate('store.about.product', { name: product.name, shop: shop.name })
                    }
                    address={siteUrl + productAddress(product.id)}
                    picture={firstColor ? pictureAddress(siteUrl, picturesUrl, firstColor.picture) : null}
                    siteName={shop.name}
                />
                {product.price > 0 && (
                    <ProductData product={product} shop={shop} siteUrl={siteUrl} picturesUrl={picturesUrl} />
                )}
            </>
        ),
        body: (
            <StoreFrame shop={shop} back>
                <div id="product" data-island={JSON.stringify(data)} dangerouslySetInnerHTML={{ __html: island }} />
            </StoreFrame>
        ),
        template: 'product',
    };
}

function missingPage({ shop, locale }: Store, title: 'product.missing' | 'missing.title'): Page {
    return {
        status: 404,
        title: locale.translate(title),
        head: <HiddenHead />,
        body: (
            <StoreFrame shop={shop} back>
                <PageMessage icon="box" title={locale.translate(title)}>
                    <a href="/" className={buttonStyle('primary')}>
                        {locale.translate('store.all')}
                    </a>
                </PageMessage>
            </StoreFrame>
        ),
    };
}

function closedPage({ translate }: Locale): Page {
    return {
        status: 503,
        title: translate('store.closed'),
        head: <HiddenHead />,
        body: (
            <main className="flex min-h-dvh flex-col px-4">
                <PageMessage icon="shop" title={translate('store.closed')} body={translate('store.closed.body')} />
            </main>
        ),
    };
}

function failedPage(url: URL, siteUrl: string, { translate }: Locale, shop: Shop | null): Page {
    const message = (
        <PageMessage icon="offline" title={translate('error.title')} body={translate('error.body')}>
            <a href={siteUrl + url.pathname + url.search} className={buttonStyle('primary')}>
                {translate('retry')}
            </a>
        </PageMessage>
    );
    return {
        status: 500,
        title: translate('error.title'),
        head: <HiddenHead />,
        body: shop ? (
            <StoreFrame shop={shop} listing={readListing(url) ?? {}}>
                {message}
            </StoreFrame>
        ) : (
            <main className="flex min-h-dvh flex-col px-4">{message}</main>
        ),
    };
}
