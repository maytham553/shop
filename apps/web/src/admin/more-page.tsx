import { use } from 'react';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import { Page, SectionsContext } from './page.tsx';
import { Row, Rows } from './rows.tsx';
import { Account } from './settings/account.tsx';

export function MorePage() {
    const translate = useTranslate();
    const sections = use(SectionsContext).filter(({ bar }) => bar === 'top');
    const go = <Icon name="go" className="size-5.5 text-muted" />;
    return (
        <Page title={translate('nav.more')} narrow>
            <Rows>
                {sections.map(({ title, rowTitle = title, icon, path }) => (
                    <Row key={path} to={path} start={<Icon name={icon} />} title={translate(rowTitle)} action={go} />
                ))}
                <Row
                    to={location.origin}
                    target="_blank"
                    start={<Icon name="shop" />}
                    title={translate('more.store')}
                    action={go}
                />
            </Rows>
            <Account />
        </Page>
    );
}
