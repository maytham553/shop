import type { Shop } from '@shop/contracts';

interface ShopIconProps {
    readonly shop: Pick<Shop, 'name' | 'logo' | 'accent'> | null;
}

export function ShopIcon({ shop }: ShopIconProps) {
    const version = shop ? (shop.logo ?? `${shop.accent} ${shop.name}`) : '';
    return <link rel="icon" type="image/svg+xml" href={`/api/public/shop/icon.svg?v=${encodeURIComponent(version)}`} />;
}
