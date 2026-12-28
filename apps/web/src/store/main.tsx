import { hydrateRoot } from 'react-dom/client';
import { loadLocale } from '../shared/locale.ts';
import { ProductIsland, type ProductIslandData } from './product-island.tsx';

const island = document.getElementById('product');
if (!island?.dataset.island) throw new Error('#product is missing');
const data = JSON.parse(island.dataset.island) as ProductIslandData;
const locale = await loadLocale(document.documentElement.lang);
hydrateRoot(island, <ProductIsland locale={locale} data={data} />);
