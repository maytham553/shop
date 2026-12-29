import type { Shop } from '@shop/contracts';

interface ShopIconProps {
    readonly shop: Pick<Shop, 'name' | 'logo' | 'accent'> | null;
}

export function ShopIcon({ shop }: ShopIconProps) {
    const address = '/api/public/shop/icon';
    if (shop?.logo)
        return <link rel="icon" type="image/png" href={`${address}.png?v=${encodeURIComponent(shop.logo)}`} />;
    const version = shop ? `${shop.accent} ${shop.name}` : '';
    return <link rel="icon" type="image/svg+xml" href={`${address}.svg?v=${encodeURIComponent(version)}`} />;
}
