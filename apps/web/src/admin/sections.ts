import type { Role } from '@shop/contracts';
import type { Section } from './page.tsx';
import { loadShopSettings } from './settings/load.ts';
import { SettingsPage } from './settings/settings-page.tsx';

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
            ],
        },
    ];
}
