import type { Role } from '@shop/contracts';
import type { Section } from './page.tsx';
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

export function sectionsFor(role: Role): Section[] {
    return [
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
