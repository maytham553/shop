import type { Role } from '@shop/contracts';
import type { Section } from './page.tsx';
import { DeletedPage } from './products/deleted-page.tsx';
import { loadDeletedProducts, loadProduct, loadProducts, loadProductToEdit } from './products/load.ts';
import { AddProductPage, EditProductPage } from './products/product-form.tsx';
import { ProductPage } from './products/product-page.tsx';
import { ProductsPage } from './products/products-page.tsx';
import { loadShopSettings } from './settings/load.ts';
import { SettingsPage } from './settings/settings-page.tsx';
import { loadUser, loadUsers } from './users/load.ts';
import { NewUserPage } from './users/new-user-page.tsx';
import { UserPage } from './users/user-page.tsx';
import { UsersPage } from './users/users-page.tsx';

const userPages = [
    { path: '/users', Component: UsersPage, loader: loadUsers },
    { path: '/users/new', Component: NewUserPage },
    { path: '/users/:id', Component: UserPage, loader: loadUser },
];

const editingPages: Section['pages'] = [
    { path: '/products/new', Component: AddProductPage },
    { path: '/products/deleted', Component: DeletedPage, loader: () => loadDeletedProducts() },
    { path: '/products/:id/edit', Component: EditProductPage, loader: ({ params }) => loadProductToEdit(params.id) },
];

export function sectionsFor(role: Role): Section[] {
    return [
        {
            title: 'nav.products',
            icon: 'box',
            path: '/products',
            pages: [
                { path: '/products', Component: ProductsPage, loader: () => loadProducts() },
                { path: '/products/:id', Component: ProductPage, loader: ({ params }) => loadProduct(params.id) },
                ...(role === 'main' ? editingPages : []),
            ],
        },
        {
            title: 'nav.settings',
            icon: 'gear',
            path: '/settings',
            pages: [
                {
                    path: '/settings',
                    Component: SettingsPage,
                    loader: role === 'main' ? loadShopSettings : () => null,
                },
                ...(role === 'main' ? userPages : []),
            ],
        },
    ];
}
