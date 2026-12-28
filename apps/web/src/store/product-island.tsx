import type { ShopDetails } from '../shared/context.tsx';
import type { Locale } from '../shared/locale.ts';
import { ProductView, type ProductViewProps } from './product-view.tsx';
import { StoreContexts } from './store-contexts.tsx';

export interface ProductIslandData extends ProductViewProps {
    readonly shop: ShopDetails;
    readonly picturesUrl: string;
}

interface ProductIslandProps {
    readonly locale: Locale;
    readonly data: ProductIslandData;
}

export function ProductIsland({ locale, data: { shop, picturesUrl, ...view } }: ProductIslandProps) {
    return (
        <StoreContexts locale={locale} shop={shop} picturesUrl={picturesUrl}>
            <ProductView {...view} />
        </StoreContexts>
    );
}
