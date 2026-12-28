import { createRoot } from 'react-dom/client';
import { CartView, type CartIslandData } from './cart-view.tsx';
import { openIsland } from './island.ts';
import { StoreContexts } from './store-contexts.tsx';

const { element, data, locale } = await openIsland('cart');
const { shop, picturesUrl, siteUrl } = data as CartIslandData;
createRoot(element).render(
    <StoreContexts locale={locale} shop={shop} picturesUrl={picturesUrl}>
        <CartView shop={shop} siteUrl={siteUrl} />
    </StoreContexts>,
);

addEventListener('pageshow', ({ persisted }) => {
    if (persisted) location.reload();
});
