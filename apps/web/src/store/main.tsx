import { hydrateRoot } from 'react-dom/client';
import { openIsland } from './island.ts';
import { ProductIsland, type ProductIslandData } from './product-island.tsx';

const { element, data, locale } = await openIsland('product');
hydrateRoot(element, <ProductIsland locale={locale} data={data as ProductIslandData} />);
