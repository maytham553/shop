import { useState } from 'react';
import { Link, useLoaderData, useRevalidator } from 'react-router';
import { api } from '../../shared/api.ts';
import { Button, buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { Notice } from '../../shared/notice.tsx';
import { Picture } from '../../shared/picture.tsx';
import { ConfirmDialog } from '../confirm-dialog.tsx';
import { Fact, Facts } from '../facts.tsx';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { useIsMain } from '../user.ts';
import { History } from './history.tsx';
import type { loadProductPage, Product } from './load.ts';
import { Quantities } from './quantities.tsx';

function Details({ price, left, wholesale, ...options }: Readonly<Product>) {
    const translate = useTranslate();
    const [first] = options.colors;
    return (
        <div className="grid content-start gap-8">
            <div className="flex items-center gap-5">
                {first && <Picture path={first.picture} alt="" use="cover" />}
                <div className="min-w-0 flex-1">
                    <Facts>
                        <Fact name={translate('price')} strong>
                            <Money amount={price} />
                        </Fact>
                        <Fact name={translate('stock.left')}>
                            <b className="font-semibold tabular-nums">{left}</b>
                        </Fact>
                        {typeof wholesale === 'number' && (
                            <Fact name={translate('wholesale.last')}>
                                <Money amount={wholesale} />
                            </Fact>
                        )}
                    </Facts>
                </div>
            </div>
            <Quantities {...options} />
        </div>
    );
}

function Actions({ id, deleted }: Readonly<Pick<Product, 'id' | 'deleted'>>) {
    const translate = useTranslate();
    const { revalidate } = useRevalidator();
    const saving = useSaving();
    const [confirming, setConfirming] = useState(false);
    const product = api.api.main.products[':id'];
    const param = { id: String(id) };

    async function runAndReload(request: Promise<unknown>) {
        await request;
        await revalidate();
    }

    return (
        <div className="grid content-start gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <ErrorNotice error={saving.error} />
            {deleted ? (
                <Button
                    kind="primary"
                    disabled={saving.busy}
                    onClick={() => void saving.run(() => runAndReload(product.restore.$post({ param })))}
                >
                    <Icon name="undo" />
                    {translate('restore')}
                </Button>
            ) : (
                <>
                    <Link to={`/products/${param.id}/stock`} className={buttonStyle('primary')}>
                        <Icon name="plus" />
                        {translate('stock.in')}
                    </Link>
                    <Link to={`/products/${param.id}/edit`} className={buttonStyle()}>
                        <Icon name="edit" />
                        {translate('edit')}
                    </Link>
                    <Link to={`/products/${param.id}/counts`} className={buttonStyle()}>
                        {translate('stock.fix')}
                    </Link>
                    <Button
                        kind="danger"
                        disabled={saving.busy}
                        onClick={() => {
                            setConfirming(true);
                        }}
                    >
                        {translate('item.delete')}
                    </Button>
                </>
            )}
            {confirming && (
                <ConfirmDialog
                    title={translate('item.delete.title')}
                    body={translate('item.delete.body')}
                    confirm={translate('item.delete')}
                    onConfirm={() => void saving.run(() => runAndReload(product.$delete({ param })))}
                    onClose={() => {
                        setConfirming(false);
                    }}
                />
            )}
        </div>
    );
}

export function ProductPage() {
    const translate = useTranslate();
    const isMain = useIsMain();
    const { product, history } = useLoaderData<typeof loadProductPage>();
    return (
        <Page title={product.name} back={product.deleted ? '/products/deleted' : '/products'}>
            {product.deleted && (
                <Notice tone="warn" icon="trash">
                    {translate('item.deleted')}
                </Notice>
            )}
            {product.wholesale === null && !product.deleted && <Notice icon="info">{translate('item.nostock')}</Notice>}
            <div
                className={`grid gap-6 ${isMain ? 'lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-8' : 'max-w-180'}`}
            >
                <Details {...product} />
                {isMain && <Actions id={product.id} deleted={product.deleted} />}
                {history.length > 0 && <History productId={product.id} first={history} />}
            </div>
        </Page>
    );
}
