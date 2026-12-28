import { Page } from '../admin/page.tsx';
import { LoadingRows } from '../admin/rows.tsx';
import { Button } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Notice } from '../shared/notice.tsx';
import { LoadError, PageMessage } from '../shared/page-message.tsx';

export function StatesPage() {
    const translate = useTranslate();
    return (
        <Page title={translate('nav.reports')} narrow>
            <div className="grid gap-4">
                <Notice icon="info">
                    {translate('cart.sent')}
                    <Button>{translate('cart.clear')}</Button>
                </Notice>
                <Notice tone="warn">{translate('order.link.out')}</Notice>
                <Notice tone="danger">{translate('order.link.broken')}</Notice>
                <Notice tone="ok" icon="check">
                    {translate('saved')}
                </Notice>
            </div>
            <LoadingRows />
            <PageMessage icon="orders" title={translate('orders.empty')} body={translate('orders.empty.body')} />
            <LoadError
                onRetry={() => {
                    location.reload();
                }}
            />
        </Page>
    );
}
