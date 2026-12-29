import type { Shop } from '@shop/contracts';
import type { Product } from './api.ts';
import { productAddress } from './addresses.ts';

export function pictureAddress(siteUrl: string, picturesUrl: string, path: string) {
    return new URL(`${picturesUrl}/${path}/600.webp`, siteUrl).href;
}

interface PublicHeadProps {
    readonly title: string;
    readonly description: string;
    readonly address: string;
    readonly picture: string | null;
    readonly siteName: string;
}

export function PublicHead({ title, description, address, picture, siteName }: PublicHeadProps) {
    return (
        <>
            <meta name="description" content={description} />
            <link rel="canonical" href={address} />
            <meta property="og:type" content="website" />
            <meta property="og:site_name" content={siteName} />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={description} />
            <meta property="og:url" content={address} />
            {picture && <meta property="og:image" content={picture} />}
        </>
    );
}

export function HiddenHead() {
    return <meta name="robots" content="noindex" />;
}

function StructuredData({ data }: { readonly data: object }) {
    const safe = JSON.stringify({ '@context': 'https://schema.org', ...data }).replaceAll('<', String.raw`\u003c`);
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safe }} />;
}

interface ShopDataProps {
    readonly name: string;
    readonly address: string;
    readonly logo: string | null;
}

export function ShopData({ name, address, logo }: ShopDataProps) {
    const identity = { name, url: address };
    const data = {
        '@graph': [
            { '@type': 'WebSite', ...identity },
            { '@type': 'OnlineStore', ...identity, logo: logo ?? undefined },
        ],
    };
    return <StructuredData data={data} />;
}

interface ProductDataProps {
    readonly product: Product;
    readonly shop: Pick<Shop, 'currency' | 'currencyDecimals'>;
    readonly siteUrl: string;
    readonly picturesUrl: string;
}

export function ProductData({ product, shop, siteUrl, picturesUrl }: ProductDataProps) {
    const isInStock = product.variants.some(({ left }) => left > 0);
    const data = {
        '@type': 'Product',
        name: product.name,
        description: product.description ?? undefined,
        image: product.colors.map(({ picture }) => pictureAddress(siteUrl, picturesUrl, picture)),
        offers: {
            '@type': 'Offer',
            url: siteUrl + productAddress(product.id),
            price: (product.price / 10 ** shop.currencyDecimals).toFixed(shop.currencyDecimals),
            priceCurrency: shop.currency,
            availability: `https://schema.org/${isInStock ? 'InStock' : 'OutOfStock'}`,
        },
    };
    return <StructuredData data={data} />;
}
