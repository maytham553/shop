import type { Role } from '@shop/contracts';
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

const categoryPages: Section['pages'] = [
    { path: '/categories', Component: CategoriesPage, loader: loadTree },
    { path: '/categories/new', Component: AddCategoryPage, loader: loadTree },
    { path: '/categories/:id', Component: EditCategoryPage, loader: ({ params }) => loadCategory(params.id) },
];

const reports: Section = {
    title: 'nav.reports',
    icon: 'chart',
    path: '/reports',
    pages: [
        { path: '/reports', Component: ReportsPage, loader: () => loadReport() },
        { path: '/expenses', Component: ExpensesPage, loader: () => loadExpenses() },
    ],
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
                ...(role === 'main' ? [...editingPages, ...categoryPages] : []),
            ],
        },
        ...(role === 'main' ? [reports] : []),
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
