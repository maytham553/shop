import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pageSize } from '@shop/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { categories, products } from '../src/modules/catalog/schema.ts';
import { shopSettings } from '../src/modules/settings/schema.ts';
import { webRoutes, type StoreServer } from '../src/web.ts';
import { startDatabase } from './database.ts';
import { createTestApp, openShop, sendJson, signInAs, siteUrl } from './test-app.ts';

interface PublicProduct {
    colors: { id: number }[];
    variants: { id: number; colorId: number; valueId: number | null; left: number }[];
}

const web = new URL('../../web/', import.meta.url);
const secrets = { wholesale: 77_123, searchWords: 'hiddenword', barcode: '6299999999999', pieces: 4321 };

let database: Awaited<ReturnType<typeof startDatabase>>;
let app: ReturnType<typeof createTestApp>;
let main: Awaited<ReturnType<typeof signInAs>>;
let lastId = 0;

type CallApi = Parameters<typeof webRoutes>[0]['callApi'];

function storeRoutes(callApi: CallApi) {
    return webRoutes({
        db: database.db,
        siteUrl,
        callApi,
        folder: fileURLToPath(web),
        loadStore: () => import(new URL('src/store/server.tsx', web).pathname) as Promise<StoreServer>,
    });
}

beforeAll(async () => {
    database = await startDatabase();
    await openShop(database.db);
    app = createTestApp(database);
    app.route(
        '/',
        storeRoutes((path) => app.request(path)),
    );
    main = await signInAs(app, database.db, 'main');
});
afterAll(() => database.stop());
beforeEach(() => database.db.update(shopSettings).set({ language: 'en', currency: 'IQD', currencyDecimals: 0 }));

async function add(changes: { colors?: string[]; values?: string[]; [field: string]: unknown } = {}) {
    lastId += 1;
    const { colors = [''], values = [], ...fields } = changes;
    const response = await sendJson(main, 'POST', '/api/main/products', {
        id: lastId,
        currency: 'IQD',
        name: 'Watch',
        price: 85_000,
        description: '',
        optionName: values.length > 0 ? 'Size' : '',
        searchWords: secrets.searchWords,
        categoryId: null,
        kind: 'public',
        barcode: '',
        colors: colors.map((name, index) => ({ name, picture: picture(index), deleted: false })),
        values: values.map((name) => ({ name, deleted: false })),
        ...fields,
    });
    expect(response.status).toBe(204);
    return lastId;
}

function picture(index: number) {
    return `products/${String(lastId)}/${String(index).padStart(12, '0')}`;
}

async function stock(id: number, pieces: number[]) {
    const { variants } = await readProduct(id);
    const lines = variants
        .map((variant, index) => ({ variantId: variant.id, quantity: pieces[index] ?? 0 }))
        .filter(({ quantity }) => quantity > 0);
    const body = { code: randomUUID(), price: secrets.wholesale, note: 'secret note', lines };
    expect((await sendJson(main, 'POST', `/api/main/products/${String(id)}/stock`, body)).status).toBe(204);
}

async function open(path: string, status = 200) {
    const response = await app.request(path);
    expect(response.status, path).toBe(status);
    return response.text();
}

async function readProduct(id: number) {
    const text = await open(`/api/public/products/${String(id)}`);
    return (JSON.parse(text) as { product: PublicProduct }).product;
}

function variantsAddress(ids: unknown[]) {
    return `/api/public/products/variants?ids=${ids.join(',')}`;
}

async function readCart(ids: unknown[]) {
    return (JSON.parse(await open(variantsAddress(ids))) as { variants: unknown[] }).variants;
}

const openProduct = (id: number, query = '') => open(`/products/${String(id)}${query}`);

function variantAddress(productId: number, variant?: { id: number }) {
    return `/products/${String(productId)}?v=${String(variant?.id)}`;
}

function optionAddresses(html: string) {
    return [...html.matchAll(/<a href="(\/products\/\d+\?v=\d+)"/g)].map(([, address]) => address);
}

function openAddresses(html: string) {
    return [...html.matchAll(/<a href="([^"]*)"[^>]*aria-current="true"/g)].map(([, address]) => address);
}

function structuredData(html: string) {
    const [, json = ''] = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html) ?? [];
    return JSON.parse(json) as { name: string; description?: string; offers: Record<string, string> };
}

describe('what leaves the server', () => {
    it('holds no wholesale price, search words, barcode, note or real quantity', async () => {
        const id = await add({ name: 'Private', barcode: secrets.barcode });
        await stock(id, [secrets.pieces]);
        const addresses = [
            '/',
            '/?q=Private',
            `/?q=${secrets.searchWords}`,
            `/products/${String(id)}`,
            '/api/public/products',
            '/api/public/products?q=Private',
            `/api/public/products/${String(id)}`,
            `/api/public/products/variants?ids=${String((await readProduct(id)).variants[0]?.id)}`,
        ];
        for (const address of addresses) {
            const text = (await open(address)).replaceAll(/<input[^>]*>|<title>.*?<\/title>/g, '');
            expect(text, address).toContain('Private');
            for (const secret of [...Object.values(secrets), 'wholesale', 'barcode', 'searchWords', 'secret note']) {
                expect(text, address).not.toContain(String(secret));
            }
        }
    });

    it('has exactly the agreed fields', async () => {
        const id = await add({ colors: ['Black'], values: ['41'], description: 'Long life' });
        await stock(id, [secrets.pieces]);
        const product = await readProduct(id);
        const [variant] = product.variants;
        const [color] = product.colors;
        expect(product).toEqual({
            id,
            name: 'Watch',
            price: 85_000,
            description: 'Long life',
            optionName: 'Size',
            colors: [{ id: color?.id, name: 'Black', picture: picture(0) }],
            values: [{ id: variant?.valueId, name: '41' }],
            variants: [{ id: variant?.id, colorId: color?.id, valueId: variant?.valueId, left: 20 }],
        });
        const { products } = JSON.parse(await open('/api/public/products')) as { products: unknown[] };
        expect(products[0]).toEqual({ id, name: 'Watch', price: 85_000, picture: picture(0), soldOut: false });
        expect(await readCart([variant?.id])).toEqual([
            { id: variant?.id, name: 'Watch', label: 'Black · 41', price: 85_000, picture: picture(0), left: 20 },
        ]);
    });

    it.each([
        [0, 0],
        [3, 3],
        [20, 20],
        [21, 20],
    ])('shows %i pieces as %i', async (pieces, left) => {
        const id = await add();
        if (pieces > 0) await stock(id, [pieces]);
        expect((await readProduct(id)).variants).toMatchObject([{ left }]);
    });
});

describe('the cart', () => {
    it('shows a deleted product as sold out, and leaves out an unknown one', async () => {
        const id = await add();
        await stock(id, [5]);
        const [variant] = (await readProduct(id)).variants;
        expect(await readCart([variant?.id, 999_999])).toMatchObject([{ id: variant?.id, left: 5 }]);
        expect((await sendJson(main, 'DELETE', `/api/main/products/${String(id)}`)).status).toBe(204);
        expect(await readCart([variant?.id])).toMatchObject([{ id: variant?.id, name: 'Watch', left: 0 }]);
    });

    it('reads 30 variants at most', async () => {
        const ids = Array.from({ length: 31 }, (_, index) => index + 1);
        await open(variantsAddress(ids.slice(0, 30)));
        for (const wrong of [ids, [], ['x'], [0], [2_147_483_648]]) await open(variantsAddress(wrong), 400);
    });

    it('has a page that search engines leave out, with what the order needs', async () => {
        await database.db.update(shopSettings).set({ deliveryFee: 6000 });
        const html = await open('/cart');
        expect(html).toContain('content="noindex"');
        expect(html).toContain('<noscript>');
        expect(html).toContain('&quot;deliveryFee&quot;:6000');
        expect(html).toContain(`&quot;siteUrl&quot;:&quot;${siteUrl}&quot;`);
    });
});

describe('product page', () => {
    it('is complete before any JavaScript', async () => {
        const description = 'First line\nSecond line';
        const id = await add({ colors: ['Black', 'Rose'], values: ['41', '45'], description });
        await stock(id, [1, 1, 1, 1]);
        const html = (await openProduct(id)).replace(/<head>.*<\/head>/s, '').replace(/data-island="[^"]*"/, '');
        expect(html).toMatch(/<h1[^>]*><bdi>Watch<\/bdi><\/h1>/);
        expect(html).toMatch(/>IQD\s85,000</);
        for (const text of ['Black', 'Size', '41', '45', description]) expect(html).toContain(`>${text}</bdi>`);
        for (const color of ['Black', 'Rose']) expect(html).toContain(`alt="${color}"`);
        expect(html).toMatch(/<div class="[^"]*invisible"><button[^>]*aria-label="Share product"/);
        expect(html).toContain(`src="https://pictures.example/${picture(0)}/600.webp"`);
        const loadedFirst = [...html.matchAll(/<img[^>]*fetchPriority="high"[^>]*alt="([^"]*)"/g)];
        expect(loadedFirst.map(([, alt]) => alt)).toEqual(['Watch · Black']);
        const [black41, black45, rose41] = (await readProduct(id)).variants;
        expect(optionAddresses(html)).toEqual(
            [black41, rose41, black41, black45].map((variant) => variantAddress(id, variant)),
        );
    });

    it('keeps the value when another color is chosen, or else opens one in stock, and fades a sold-out color', async () => {
        const id = await add({ colors: ['Black', 'Rose', 'Blue', 'Gray'], values: ['41', '45'] });
        await stock(id, [1, 1, 1, 1, 1]);
        const [, black45, , rose45, blue41, , , gray45] = (await readProduct(id)).variants;
        const html = await openProduct(id, `?v=${String(black45?.id)}`);
        const colors = [black45, rose45, blue41, gray45].map((variant) => variantAddress(id, variant));
        expect(optionAddresses(html).slice(0, 4)).toEqual(colors);
        const faded = [...html.matchAll(/<a href="([^"]*)"[^>]*class="[^"]* opacity-45[ "]/g)];
        expect(faded.map(([, address]) => address)).toEqual([variantAddress(id, gray45)]);
    });

    it('opens the variant of a label link, even a sold-out one, and without it the first in stock', async () => {
        const id = await add({ colors: ['Black', 'Rose'], values: ['41', '45'] });
        const other = await readProduct(await add());
        await stock(id, [0, 0, 5]);
        const [, soldOut, inStock] = (await readProduct(id)).variants;

        const first = await openProduct(id);
        expect(openAddresses(first)).toEqual([variantAddress(id, inStock), variantAddress(id, inStock)]);
        expect(first).not.toContain('Sold out');

        const label = await openProduct(id, `?v=${String(soldOut?.id)}`);
        expect(label).toContain('Sold out');
        expect(label).toMatch(/aria-disabled="true" aria-current="true"[^>]*><bdi>45</);

        for (const wrong of [other.variants[0]?.id, 999_999, 'x', '']) {
            expect(openAddresses(await openProduct(id, `?v=${String(wrong)}`))).toEqual(openAddresses(first));
        }
        expect(label).toContain(`<link rel="canonical" href="${siteUrl}/products/${String(id)}"/>`);
    });

    it('keeps a name and description inside the page', async () => {
        const text = `</script><script>alert(1)</script><!--head--><!--body--> "quoted" 'single' $& $\` &lt;`;
        const id = await add({ name: text, description: text });
        for (const html of [await openProduct(id), await open('/')]) {
            expect(html).not.toContain('<script>alert');
            expect(html).not.toContain('</script><script');
            expect(html.match(/<\/html>/g)).toHaveLength(1);
        }
        const html = await openProduct(id);
        expect(structuredData(html)).toMatchObject({ name: text, description: text });
        const island = /data-island="([^"]*)"/.exec(html)?.[1] ?? '';
        const unescaped = island
            .replaceAll('&quot;', '"')
            .replaceAll('&#x27;', "'")
            .replaceAll('&lt;', '<')
            .replaceAll('&gt;', '>')
            .replaceAll('&amp;', '&');
        expect(JSON.parse(unescaped)).toMatchObject({ product: { name: text, description: text } });
    });

    it.each([
        ['IQD', 0, '85000'],
        ['USD', 2, '850.00'],
        ['KWD', 3, '85.000'],
    ])('tells search engines the price in %s with %i decimals', async (currency, currencyDecimals, price) => {
        const id = await add();
        await database.db.update(shopSettings).set({ currency, currencyDecimals });
        const offer = { price, priceCurrency: currency };
        expect(structuredData(await openProduct(id)).offers).toMatchObject({
            ...offer,
            availability: 'https://schema.org/OutOfStock',
        });
        await stock(id, [1]);
        expect(structuredData(await openProduct(id)).offers).toMatchObject({
            ...offer,
            availability: 'https://schema.org/InStock',
        });
    });

    it('is not offered to search engines as free while its price is 0', async () => {
        const id = await add({ price: 0 });
        await stock(id, [1]);
        const html = await openProduct(id);
        expect(html).toMatch(/>IQD\s0</);
        expect(html).toContain(`<link rel="canonical" href="${siteUrl}/products/${String(id)}"/>`);
        expect(html).not.toContain('application/ld+json');
    });

    it('describes itself when its link is shared', async () => {
        const html = await openProduct(await add({ name: 'Speaker', description: 'Loud' }));
        expect(html).toContain('<title>Speaker · Example</title>');
        expect(html).toContain('<meta name="description" content="Loud"/>');
        expect(html).toContain('<meta property="og:title" content="Speaker"/>');
        expect(html).toContain(`<meta property="og:image" content="https://pictures.example/${picture(0)}/600.webp"/>`);
    });

    it('names itself and the shop when it has no description', async () => {
        const html = await openProduct(await add({ name: 'شاحن "Fast" <65W> & كيبل' }));
        const sentence =
            '\u2068شاحن &quot;Fast&quot; &lt;65W&gt; &amp; كيبل\u2069 from \u2068Example\u2069. See the price, and order on WhatsApp.';
        expect(html).toContain(`<meta name="description" content="${sentence}"/>`);
        expect(html).toContain(`<meta property="og:description" content="${sentence}"/>`);
    });

    it('answers 404 for a deleted, missing or wrong product', async () => {
        const id = String(await add());
        expect((await sendJson(main, 'DELETE', `/api/main/products/${id}`)).status).toBe(204);
        for (const wrong of [id, '999999', 'abc', '1.5e3']) {
            const response = await app.request(`/products/${wrong}`);
            expect(response.status, wrong).toBe(404);
        }
        expect(await open(`/products/${id}`, 404)).toContain('This product is no longer available');
        expect(await open('/')).not.toContain(`href="/products/${id}"`);
    });
});

describe('products page', () => {
    it('needs no JavaScript, and its search is a form', async () => {
        await add({ name: 'Loudspeaker' });
        const html = await open('/?q=loudspeaker');
        expect(html).toContain('Loudspeaker');
        expect(html).not.toContain('Watch');
        expect(html).toContain('name="q" value="loudspeaker"');
        expect(html).toContain('content="noindex"');
        for (const page of [html, await open('/')]) {
            expect(page.match(/<script(?! type="application\/ld\+json")[^>]*>/g)).toEqual([
                '<script type="module" src="/src/store/cart-count.ts">',
                '<script type="module" src="/src/store/open-category.ts">',
                '<script type="module" src="/src/store/more-products.ts">',
            ]);
        }
    });

    it('shows what is sold out, and opens the variant of a scanned barcode', async () => {
        const id = await add({ name: 'Projector', barcode: '6291111111111' });
        const [variant] = (await readProduct(id)).variants;
        for (const address of ['/?q=projector', '/?q=6291111111111']) {
            expect(await open(address)).toContain('Sold out');
        }
        await stock(id, [1]);
        const html = await open('/?q=6291111111111');
        expect(html).not.toContain('Sold out');
        expect(optionAddresses(html)).toEqual([variantAddress(id, variant)]);
    });

    it('says when nothing is found, and shows every product for an empty search', async () => {
        const none = await open('/?q=%22%3E%3Cscript%3Exyz');
        expect(none).toContain('No results');
        expect(none).not.toContain('"><script>');
        expect(await open('/?q=+')).toContain('Loudspeaker');
    });

    it.each([
        ['/?q=%E0%A4%A', 200],
        ['/?q=%', 200],
        [`/?q=${'x'.repeat(5000)}`, 404],
        ['/?q=%00', 404],
        ['/?before=abc', 404],
        ['/?before=1', 404],
        ['/?before=-1', 404],
        ['/?before=99999999999', 404],
        ['/?q=watch&before=999999', 404],
        ['/?q=watch&before=abc', 404],
        ['/%E0%A4%A', 404],
        ['/products/%E0%A4%A', 404],
        ['/products/a%2Fb', 404],
        ['/products/1/2', 404],
    ])('answers the broken address %s with a page', async (address, status) => {
        expect(await open(address, status)).toContain('</html>');
    });

    it('leads to every product through ordinary links', async () => {
        while (lastId < pageSize * 2 + 1) await add();
        const hidden = new Set(await deletedIds());
        const seen: number[] = [];
        let next: string | undefined = '/';
        while (next) {
            const html = await open(next);
            expect(html).toContain(`<link rel="canonical" href="${siteUrl}${next}"/>`);
            seen.push(...[...html.matchAll(/href="\/products\/(\d+)"/g)].map(([, id]) => Number(id)));
            next = /href="(\/\?before=\d+)"/.exec(html)?.[1];
            expect(html.includes('Try again')).toBe(next !== undefined);
        }
        const all = Array.from({ length: lastId }, (_, index) => lastId - index).filter((id) => !hidden.has(id));
        expect(seen).toEqual(all);

        const sitemap = await open('/sitemap.xml');
        expect([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address)).toEqual([
            `${siteUrl}/`,
            ...all.map((id) => `${siteUrl}/products/${String(id)}`),
        ]);
        expect(await open('/robots.txt')).toContain(`Disallow: /admin\n\nSitemap: ${siteUrl}/sitemap.xml`);
    });
});

it('leads to every result of a search through ordinary links', async () => {
    const ids: number[] = [];
    while (ids.length < pageSize * 2) ids.unshift(await add({ name: 'Café & co' }));
    const seen: number[] = [];
    let next: string | undefined = '/?q=caf%C3%A9+%26+co';
    while (next) {
        const html = await open(next);
        seen.push(...[...html.matchAll(/href="\/products\/(\d+)"/g)].map(([, id]) => Number(id)));
        next = /href="(\/\?q=[^"]*before=\d+)"/.exec(html)?.[1]?.replaceAll('&amp;', '&');
    }
    expect(seen).toEqual(ids);
});

describe('categories', () => {
    const headOf = (html: string) => ({
        title: /<title>(.*?)<\/title>/.exec(html)?.[1],
        description: /<meta name="description" content="(.*?)"/.exec(html)?.[1],
        canonical: /<link rel="canonical" href="(.*?)"/.exec(html)?.[1],
        picture: /<meta property="og:image" content="(.*?)"/.exec(html)?.[1],
    });
    const linksOf = (html: string) => {
        const row = /<nav id="categories".*?<\/nav>/s.exec(html)?.[0] ?? '';
        return [...row.matchAll(/<a href="(.*?)"/g)].map(([, address]) => address?.replaceAll('&amp;', '&'));
    };
    const openTile = (html: string) =>
        /<a href="([^"]*)" aria-current="page"/.exec(html)?.[1]?.replaceAll('&amp;', '&');
    let audio: number;
    let wireless: number;
    let empty: number;

    async function addCategory(name: string, parentId: number | null, image: string | null = null) {
        const response = await sendJson(main, 'POST', '/api/main/categories', { name, parentId, picture: image });
        return ((await response.json()) as { id: number }).id;
    }

    it('leave the first page as it was while no category has products', async () => {
        const read = async () => [await open('/'), await open('/?before=3'), await open('/?q=watch')];
        const before = await read();
        expect(before.join('')).not.toContain('<nav');
        expect(before[2]).toContain('href="/" aria-label="Clear the search"');
        empty = await addCategory('Empty', null);
        expect(await read()).toEqual(before);
    });

    it('have a row of tiles, and keep the searched text', async () => {
        audio = await addCategory('Audio & "video"', null, 'categories/0123456789ab');
        wireless = await addCategory('السماعات', audio);
        for (let count = 0; count < pageSize + 1; count += 1) await add({ name: 'Earbuds', categoryId: wireless });
        const [all, first, second] = ['/', `/?category=${String(audio)}`, `/?category=${String(wireless)}`];
        const start = await open('/');
        expect(linksOf(start)).toEqual([all, first]);
        expect(openTile(start)).toBe('/');
        expect(start).toContain('https://pictures.example/categories/0123456789ab/240.webp');

        const inside = await open(second);
        expect(linksOf(inside)).toEqual([all, first, second]);
        expect(openTile(inside)).toBe(second);
        expect(inside).toMatch(/aria-current="page"[^>]*><span[^>]*><svg/);
        expect(inside).toContain(`<input type="hidden" name="category" value="${String(wireless)}"/>`);
        expect(inside).toContain('placeholder="Search this category"');

        const found = await open(`/?q=earbuds&category=${String(wireless)}`);
        const kept = (category: number) => `/?q=earbuds&category=${String(category)}`;
        expect(linksOf(found)).toEqual(['/?q=earbuds', kept(audio), kept(wireless)]);
        expect(found).toContain(`href="${second}" aria-label="Clear the search"`);
        expect(found).toMatch(
            new RegExp(String.raw`href="/\?q=earbuds&amp;category=${String(wireless)}&amp;before=\d+"`),
        );
        expect(found).toContain('content="noindex"');
    });

    it('say where nothing was found, and lead to the whole shop', async () => {
        const html = await open(`/?q=nothinglikethis&category=${String(wireless)}`);
        expect(html).toContain('No results in “\u2068السماعات\u2069”');
        expect(html).toContain('href="/?q=nothinglikethis"');
        const everywhere = await open('/?q=nothinglikethis');
        expect(everywhere).toContain('No results');
        expect(everywhere).toContain('All products');
    });

    it('tell search engines what each page is', async () => {
        await database.db.update(shopSettings).set({ about: 'Phones in Baghdad', logo: 'shop/0123456789ab' });
        const second = await open(`/?category=${String(wireless)}`);
        expect(headOf(second)).toEqual({
            title: 'السماعات · Audio &amp; &quot;video&quot; · Example',
            description:
                '\u2068السماعات\u2069 from \u2068Example\u2069. See the products and their prices, and order on WhatsApp.',
            canonical: `${siteUrl}/?category=${String(wireless)}`,
            picture: 'https://pictures.example/shop/0123456789ab/600.webp',
        });
        expect([...second.matchAll(/<h1.*?<\/h1>/g)].map(([heading]) => heading)).toEqual([
            '<h1 class="sr-only"><bdi>السماعات</bdi></h1>',
        ]);
        expect(second).not.toContain('application/ld+json');
        const first = headOf(await open(`/?category=${String(audio)}`));
        expect(first).toMatchObject({
            title: 'Audio &amp; &quot;video&quot; · Example',
            picture: 'https://pictures.example/categories/0123456789ab/600.webp',
        });

        const next = /href="(\/\?category=\d+&amp;before=\d+)"/.exec(second)?.[1];
        expect(headOf(await open(next?.replaceAll('&amp;', '&') ?? '')).canonical).toBe(`${siteUrl}${next ?? ''}`);
        await database.db.update(shopSettings).set({ about: null, logo: null });
    });

    it('answer 404 and leave the sitemap while they are empty', async () => {
        for (const wrong of [String(empty), '999999', 'x', '', '0']) {
            expect(await open(`/?category=${wrong}`, 404)).toContain('Page not found');
        }
        const categoriesIn = async () => [...(await open('/sitemap.xml')).matchAll(/category=(\d+)/g)];
        expect((await categoriesIn()).map(([, id]) => Number(id))).toEqual([audio, wireless]);
        await database.db.update(products).set({ categoryId: null });
        expect(await categoriesIn()).toEqual([]);
        expect(await open('/')).not.toContain('<nav');
        await database.db.delete(categories);
    });
});

async function deletedIds() {
    const response = await main.request('/api/main/products/deleted');
    return ((await response.json()) as { products: { id: number }[] }).products.map(({ id }) => id);
}

describe('the shop', () => {
    it('tells search engines its name, address and logo on the first page alone', async () => {
        const name = 'محلي </script><script>alert(1)</script> "Shop" & sons';
        await database.db.update(shopSettings).set({ name, logo: null });
        const about = { name, url: `${siteUrl}/` };
        const website = { '@type': 'WebSite', ...about };
        const store = { '@type': 'OnlineStore', ...about };
        const first = await open('/');
        expect(first).not.toContain('<script>alert');
        expect(structuredData(first)).toEqual({ '@context': 'https://schema.org', '@graph': [website, store] });

        await database.db.update(shopSettings).set({ logo: 'shop/0123456789ab' });
        const logo = 'https://pictures.example/shop/0123456789ab/600.webp';
        expect(structuredData(await open('/'))).toMatchObject({ '@graph': [website, { ...store, logo }] });

        await add();
        for (const address of [`/?before=${String(await add())}`, '/?q=watch']) {
            const html = await open(address);
            expect(html).toContain('id="products"');
            expect(html).not.toContain('application/ld+json');
        }
        await database.db.update(shopSettings).set({ name: 'Example', logo: null });
    });

    it('has its language, direction and color in the first HTML', async () => {
        await database.db.update(shopSettings).set({ language: 'ar', accent: 'green' });
        expect(await open('/')).toContain('<html lang="ar" dir="rtl" style="--color-accent: #0b6b57">');
    });

    describe('what it sells', () => {
        const general = 'See the products and their prices, and order on WhatsApp.';
        const headOf = (html: string) => [
            /<title>(.*?)<\/title>/.exec(html)?.[1],
            /<meta property="og:title" content="(.*?)"\/>/.exec(html)?.[1],
            /<meta name="description" content="(.*?)"\/>/.exec(html)?.[1],
            /<meta property="og:description" content="(.*?)"\/>/.exec(html)?.[1],
        ];
        const sell = (about: string | null) => database.db.update(shopSettings).set({ about });
        afterEach(() => sell(null));

        it.each([
            [null, 'Example', general],
            ['Phones in Baghdad', 'Example · Phones in Baghdad', `Phones in Baghdad. ${general}`],
            ['كل شيء للهاتف!', 'Example · كل شيء للهاتف!', `كل شيء للهاتف! ${general}`],
            [
                'شواحن USB-C <65W> & "more"',
                'Example · شواحن USB-C &lt;65W&gt; &amp; &quot;more&quot;',
                `شواحن USB-C &lt;65W&gt; &amp; &quot;more&quot;. ${general}`,
            ],
        ])('is in the title and description of the list for "%s"', async (about, title, description) => {
            await sell(about);
            await add();
            for (const address of ['/', `/?before=${String(await add())}`]) {
                expect(headOf(await open(address))).toEqual([title, title, description, description]);
            }
        });

        it('appears nowhere else', async () => {
            const id = await add();
            await sell('Only for search engines');
            const first = await open('/');
            expect(first.replace(/<head>.*<\/head>/s, '')).not.toContain('Only for search engines');
            expect(first).toContain('<meta property="og:site_name" content="Example"/>');
            expect(JSON.stringify(structuredData(first))).not.toContain('Only for search engines');
            for (const address of ['/?q=watch', '/cart', '/missing', `/products/${String(id)}`]) {
                expect(await (await app.request(address)).text(), address).not.toContain('Only for search engines');
            }
        });
    });

    it('gives the icon a new address when the logo, the name or the color changes', async () => {
        const readAddress = async () => /<link rel="icon"[^>]*href="([^"]*)"/.exec(await open('/missing', 404))?.[1];
        const changes = [
            { logo: null },
            { name: 'Other & name' },
            { accent: 'red' as const },
            { logo: 'shop/0123456789ab' },
        ];
        const addresses = [];
        for (const change of changes) {
            await database.db.update(shopSettings).set(change);
            addresses.push(await readAddress());
        }
        await database.db.update(shopSettings).set({ name: 'Example', logo: null });
        expect(addresses.at(0)).toContain('/icon.svg?v=');
        expect(addresses.at(-1)).toContain('/icon.png?v=');
        expect(new Set(addresses).size).toBe(changes.length);
    });

    it('shows a changed price at the next visit', async () => {
        const id = await add();
        const response = await app.request(`/products/${String(id)}`);
        expect(response.headers.get('cache-control')).toBe('no-cache');
        await database.db.update(products).set({ price: 70_000 }).where(eq(products.id, id));
        expect(await openProduct(id)).toMatch(/>IQD\s70,000</);
    });

    it('answers 500 with the error page when the products cannot be read', async () => {
        vi.spyOn(console, 'error').mockReturnValue();
        const broken = storeRoutes((path) =>
            path.includes('products') ? new Response(null, { status: 500 }) : app.request(path),
        );
        const response = await broken.request('/?q=watch');
        expect(response.status).toBe(500);
        const html = await response.text();
        expect(html).toContain('Example');
        expect(html).toContain('Could not connect');
        expect(html).toContain(`href="${siteUrl}/?q=watch"`);
    });

    it('has an error page that needs neither the database nor the settings', async () => {
        vi.spyOn(console, 'error').mockReturnValue();
        const broken = storeRoutes(() => Promise.reject(new Error('no database')));
        const response = await broken.request('/products/1', { headers: { 'accept-language': 'ar-IQ,ar;q=0.9' } });
        expect(response.status).toBe(500);
        const html = await response.text();
        expect(html).toContain('<html lang="ar" dir="rtl">');
        expect(html).toContain('تعذّر الاتصال');

        const crafted = await (await broken.request('http://localhost//other-site/')).text();
        expect(crafted).toContain(`href="${siteUrl}//other-site/"`);
    });

    it('is closed before the first setup, and search engines do not save that page', async () => {
        await database.db.delete(shopSettings);
        const html = await open('/', 503);
        expect(html).toContain('The shop is not open yet');
        expect(html).toContain('content="noindex"');
        expect(html).not.toContain('Watch');
    });
});
