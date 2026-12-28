import { useLoaderData } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { Page } from '../page.tsx';
import { Account } from './account.tsx';
import type { LoadedSettings } from './load.ts';
import { ShopForm } from './shop-form.tsx';

export function SettingsPage() {
    const translate = useTranslate();
    const forMain = useLoaderData<LoadedSettings | null>();
    return (
        <Page title={translate('nav.settings')} narrow>
            {forMain && <ShopForm {...forMain} />}
            <Account />
        </Page>
    );
}
