import type { Role } from '@shop/contracts';
import { redirect } from 'react-router';
import { CategoriesPage } from './categories/categories-page.tsx';
import { AddCategoryPage, EditCategoryPage } from './categories/category-form.tsx';
import { loadCategory, loadTree } from './categories/load.ts';
import { ExpensesPage } from './expenses/expenses-page.tsx';
import { loadExpenses } from './expenses/load.ts';
import { loadInvoice, loadOrder, loadOrdersPage, loadOrderToEdit } from './orders/load.ts';
import { EditOrderPage } from './orders/edit-order-page.tsx';
import { NewOrderPage } from './orders/new-order-page.tsx';
import { OrderPage } from './orders/order-page.tsx';
import { OrdersPage } from './orders/orders-page.tsx';
import { loadNewOrder } from './orders/start.ts';
import { MorePage } from './more-page.tsx';
import type { Section } from './page.tsx';
import { DeletedPage } from './products/deleted-page.tsx';
import { CountsPage } from './products/counts-page.tsx';
import {
    loadBatch,
    loadDeletedProducts,
    loadProduct,
    loadProductPage,
    loadProductsPage,
    loadProductToEdit,
    loadService,
} from './products/load.ts';
import { AddProductPage, EditProductPage } from './products/product-form.tsx';
import { ProductPage } from './products/product-page.tsx';
import { ProductsPage } from './products/products-page.tsx';
import { AddServicePage, ServicePage } from './products/service-pages.tsx';
import { StockInPage } from './products/stock-in-page.tsx';
import { WholesalePage } from './products/wholesale-page.tsx';
import { loadReport } from './reports/load.ts';
import { ReportsPage } from './reports/reports-page.tsx';
import { loadShopSettings } from './settings/load.ts';
import { MyAccountPage, SettingsPage } from './settings/settings-page.tsx';
import { loadUser, loadUsers } from './users/load.ts';
import { NewUserPage } from './users/new-user-page.tsx';
import { UserPage } from './users/user-page.tsx';
import { UsersPage } from './users/users-page.tsx';

const editingPages: Section['pages'] = [
    { path: '/products/new', Component: AddProductPage, loader: loadTree },
    { path: '/products/deleted', Component: DeletedPage, loader: () => loadDeletedProducts() },
    { path: '/products/:id/edit', Component: EditProductPage, loader: ({ params }) => loadProductToEdit(params.id) },
    { path: '/products/:id/stock', Component: StockInPage, loader: ({ params }) => loadProduct(params.id) },
    { path: '/services/new', Component: AddServicePage },
    { path: '/services/:id', Component: ServicePage, loader: ({ params }) => loadService(params.id) },
    {
        path: '/products/:id/labels',
        lazy: async () => ({ Component: (await import('./products/labels-page.tsx')).LabelsPage }),
        loader: ({ params }) => loadProduct(params.id),
    },
    { path: '/products/:id/counts', Component: CountsPage, loader: ({ params }) => loadProduct(params.id) },
    {
        path: '/products/:id/stock/:batchId',
        Component: WholesalePage,
        loader: ({ params }) => loadBatch(params.id, params.batchId),
    },
];

const mainSections: Section[] = [
    {
        title: 'cats',
        icon: 'list',
        path: '/categories',
        bar: 'top',
        pages: [
            { path: '/categories', Component: CategoriesPage, loader: loadTree },
            { path: '/categories/new', Component: AddCategoryPage, loader: loadTree },
            { path: '/categories/:id', Component: EditCategoryPage, loader: ({ params }) => loadCategory(params.id) },
        ],
    },
    {
        title: 'exp',
        icon: 'cash',
        path: '/expenses',
        pages: [{ path: '/expenses', Component: ExpensesPage, loader: () => loadExpenses() }],
    },
    {
        title: 'nav.reports',
        icon: 'chart',
        path: '/reports',
        pages: [{ path: '/reports', Component: ReportsPage, loader: () => loadReport() }],
    },
    {
        title: 'nav.users',
        icon: 'users',
        path: '/users',
        bar: 'top',
        pages: [
            { path: '/users', Component: UsersPage, loader: loadUsers },
            { path: '/users/new', Component: NewUserPage },
            { path: '/users/:id', Component: UserPage, loader: loadUser },
        ],
    },
    {
        title: 'nav.settings',
        rowTitle: 'more.shop',
        icon: 'gear',
        path: '/settings',
        bar: 'top',
        pages: [{ path: '/settings', Component: SettingsPage, loader: loadShopSettings }],
    },
    {
        title: 'nav.more',
        icon: 'more',
        path: '/more',
        bar: 'bottom',
        pages: [
            {
                path: '/more',
                Component: MorePage,
                loader: () => (matchMedia('(min-width: 48rem)').matches ? redirect('/settings') : null),
            },
        ],
    },
];

const myAccount: Section = {
    title: 'set.me',
    icon: 'user',
    path: '/settings',
    pages: [{ path: '/settings', Component: MyAccountPage }],
};

export function sectionsFor(role: Role): Section[] {
    return [
        {
            title: 'nav.orders',
            icon: 'orders',
            path: '/orders',
            pages: [
                { path: '/orders', Component: OrdersPage, loader: ({ request }) => loadOrdersPage(request.url, role) },
                { path: '/orders/:id', Component: OrderPage, loader: ({ params }) => loadOrder(params.id) },
                {
                    path: '/orders/:id/edit',
                    Component: EditOrderPage,
                    loader: ({ params }) => loadOrderToEdit(params.id),
                },
                {
                    path: '/orders/:id/invoice',
                    lazy: async () => ({ Component: (await import('./orders/invoice-page.tsx')).InvoicePage }),
                    loader: ({ params }) => loadInvoice(params.id),
                },
                { path: '/new', Component: NewOrderPage, loader: ({ request }) => loadNewOrder(request.url) },
            ],
        },
        {
            title: 'nav.products',
            icon: 'box',
            path: '/products',
            pages: [
                { path: '/products', Component: ProductsPage, loader: ({ request }) => loadProductsPage(request.url) },
                { path: '/products/:id', Component: ProductPage, loader: ({ params }) => loadProductPage(params.id) },
                ...(role === 'main' ? editingPages : []),
            ],
        },
        ...(role === 'main' ? mainSections : [myAccount]),
    ];
}
