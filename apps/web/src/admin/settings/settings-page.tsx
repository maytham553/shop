import { useLoaderData } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Page } from '../page.tsx';
import { Row, Rows } from '../rows.tsx';
import { Account } from './account.tsx';
import type { LoadedSettings } from './load.ts';
import { ShopForm } from './shop-form.tsx';

export function SettingsPage() {
    const translate = useTranslate();
    const forMain = useLoaderData<LoadedSettings | null>();
    return (
        <Page title={translate('nav.settings')} narrow>
            {forMain && (
                <>
                    <Rows>
                        <Row
                            to="/users"
                            start={<Icon name="users" />}
                            title={translate('nav.users')}
                            end={<Icon name="go" />}
                        />
                    </Rows>
                    <ShopForm {...forMain} />
                </>
            )}
            <Account />
        </Page>
    );
}
