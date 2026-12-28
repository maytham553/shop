import type { Shop } from '@shop/contracts';
import { useTranslate } from '../shared/context.tsx';

interface StoreProps {
    readonly shop: Shop | null;
}

export function Store({ shop }: StoreProps) {
    const translate = useTranslate();
    return <h1 className="p-4">{shop?.name ?? translate('store.closed')}</h1>;
}
