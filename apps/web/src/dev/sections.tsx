import type { Section } from '../admin/sections.ts';
import { FieldsPage } from './fields-page.tsx';
import { OrderPage, OrdersPage } from './orders-pages.tsx';
import { PicturesPage } from './pictures-page.tsx';
import { SettingsPage } from './settings-page.tsx';
import { StatesPage } from './states-page.tsx';

export const sections: Section[] = [
    {
        title: 'nav.orders',
        icon: 'orders',
        path: '/',
        pages: [
            { path: '/', element: <OrdersPage /> },
            { path: '/order', element: <OrderPage /> },
            { path: '/pictures', element: <PicturesPage /> },
        ],
    },
    { title: 'nav.products', icon: 'box', path: '/fields', pages: [{ path: '/fields', element: <FieldsPage /> }] },
    { title: 'nav.reports', icon: 'chart', path: '/states', pages: [{ path: '/states', element: <StatesPage /> }] },
    {
        title: 'nav.settings',
        icon: 'gear',
        path: '/settings',
        pages: [
            { path: '/settings', element: <SettingsPage /> },
            {
                path: '/broken',
                element: null,
                loader: () => {
                    throw new Error('A page that does not load');
                },
            },
        ],
    },
];
