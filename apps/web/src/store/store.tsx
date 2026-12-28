import type { Shop } from '@shop/contracts';
import type { Translate } from '../shared/locale.ts';

interface StoreProps {
    readonly shop: Shop | null;
    readonly translate: Translate;
}

export function Store({ shop, translate }: StoreProps) {
    return <h1 className="p-4 text-xl">{shop?.name ?? translate('store.closed')}</h1>;
}
