import { expect, it } from 'vitest';
import type { Role } from '@shop/contracts';
import { sectionsFor } from '../src/admin/sections.ts';

const inBar = (role: Role, place: 'top' | 'bottom') =>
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
