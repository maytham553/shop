import { Link } from 'react-router';
import { buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { DateTime } from '../../shared/date-time.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { Page } from '../page.tsx';
import type { ConfirmedOrder } from './start.ts';

interface UsedLinkProps {
    readonly order: ConfirmedOrder;
}

export function UsedLink({ order: { id, by, at } }: UsedLinkProps) {
    const translate = useTranslate();
    return (
        <Page title={translate('order.new')} back="/orders">
            <PageMessage
                icon="check"
                title={translate('order.link.used')}
                body={
                    <>
                        <bdi>{by}</bdi> · <DateTime at={at} />
                    </>
                }
            >
                <Link to={`/orders/${String(id)}`} className={buttonStyle('primary')}>
                    {translate('order.open')}
                </Link>
            </PageMessage>
        </Page>
    );
}
