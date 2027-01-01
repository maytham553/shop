import type { Role } from '@shop/contracts';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { expect, it, vi } from 'vitest';
import { MorePage } from '../src/admin/more-page.tsx';
import { SectionsContext, type Section } from '../src/admin/page.tsx';
import { ReloadContext } from '../src/admin/reload.ts';
import { sectionsFor } from '../src/admin/sections.ts';
import { LocaleProvider } from '../src/shared/context.tsx';
import { loadLocale } from '../src/shared/locale.ts';

const inBar = (role: Role, place: Section['bar']) =>
    sectionsFor(role)
        .filter(({ bar = place }) => bar === place)
        .map(({ path }) => path);

it('shows the main role five places on a phone and every page on a laptop', () => {
    expect(inBar('main', 'bottom')).toEqual(['/orders', '/products', '/expenses', '/reports', '/more']);
    expect(inBar('main', 'top')).toEqual([
        '/orders',
        '/products',
        '/categories',
        '/expenses',
        '/reports',
        '/users',
        '/settings',
    ]);
});

it('lists in "More" every main page that the phone bar does not show, then the shop', async () => {
    vi.stubGlobal('location', { origin: 'https://shop.example.com' });
    const locale = await loadLocale('en');
    const router = createMemoryRouter([{ path: '/', element: <MorePage /> }]);
    const html = renderToString(
        <LocaleProvider locale={locale}>
            <ReloadContext value={() => Promise.resolve()}>
                <SectionsContext value={sectionsFor('main')}>
                    <RouterProvider router={router} />
                </SectionsContext>
            </ReloadContext>
        </LocaleProvider>,
    );
    const [, main = ''] = html.split('<main');
    const [rows = ''] = main.split('</ul>');
    const inPhoneBar = inBar('main', 'bottom');
    const notInPhoneBar = sectionsFor('main')
        .map(({ path }) => path)
        .filter((path) => !inPhoneBar.includes(path));
    expect([...rows.matchAll(/href="([^"]*)"/g)].map(([, href]) => href)).toEqual([
        ...notInPhoneBar,
        'https://shop.example.com',
    ]);
});

it('gives sales three places and no page of the main role', () => {
    const places = ['/orders', '/products', '/settings'];
    expect(inBar('sales', 'bottom')).toEqual(places);
    expect(inBar('sales', 'top')).toEqual(places);
    const pages = sectionsFor('sales').flatMap((section) => section.pages.map(({ path }) => path));
    expect(pages).toEqual([
        '/orders',
        '/orders/:id',
        '/orders/:id/edit',
        '/orders/:id/invoice',
        '/new',
        '/products',
        '/products/:id',
        '/settings',
    ]);
});
