import type { Shop } from '@shop/contracts';
import { useTranslate } from '../shared/context.tsx';
import { PageMessage } from '../shared/page-message.tsx';
import { Picture } from '../shared/picture.tsx';

interface StoreProps {
    readonly shop: Shop | null;
}

export function Store({ shop }: StoreProps) {
    const translate = useTranslate();
    if (!shop) {
        return (
            <main className="flex min-h-dvh flex-col px-4">
                <PageMessage icon="shop" title={translate('store.closed')} body={translate('store.closed.body')} />
            </main>
        );
    }
    return (
        <h1 className="p-4">
            {shop.logo ? <Picture path={shop.logo} alt={shop.name} use="logo" /> : <bdi>{shop.name}</bdi>}
        </h1>
    );
}
