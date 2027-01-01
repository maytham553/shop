import { useLoaderData } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { Page } from '../page.tsx';
import { Account } from './account.tsx';
import type { LoadedSettings } from './load.ts';
import { ShopForm } from './shop-form.tsx';

export function SettingsPage() {
    const translate = useTranslate();
    const settings = useLoaderData<LoadedSettings>();
    return (
        <Page title={translate('nav.settings')} phoneBack="/more" narrow>
            <ShopForm {...settings} />
            <div className="max-md:hidden">
                <Account />
            </div>
        </Page>
    );
}

export function MyAccountPage() {
    const translate = useTranslate();
    return (
        <Page title={translate('set.me')} narrow>
            <Account />
        </Page>
    );
}
