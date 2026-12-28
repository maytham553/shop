import { useState } from 'react';
import { Link, useLoaderData, useRevalidator } from 'react-router';
import { api } from '../../shared/api.ts';
import { Button, buttonStyle } from '../../shared/button.tsx';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { DateTime } from '../../shared/date-time.tsx';
import { Icon } from '../../shared/icon.tsx';
import { formatMoney, Money } from '../../shared/money.tsx';
import { Notice } from '../../shared/notice.tsx';
import { Picture } from '../../shared/picture.tsx';
import { ConfirmDialog } from '../confirm-dialog.tsx';
import { Fact, Facts } from '../facts.tsx';
import { Page } from '../page.tsx';
import { Row, Rows, rowsStyle } from '../rows.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { useIsMain } from '../user.ts';
import type { loadProduct } from './load.ts';

type Product = Awaited<ReturnType<typeof loadProduct>>;

function Details({ price, optionName, colors, values }: Readonly<Product>) {
    const translate = useTranslate();
    const [first] = colors;
    return (
        <div className="grid content-start gap-8">
            <div className="flex items-center gap-5">
                {first && <Picture path={first.picture} alt="" use="cover" />}
                <div className="min-w-0 flex-1">
                    <Facts>
                        <Fact name={translate('price')} strong>
                            <Money amount={price} />
                        </Fact>
                        {values.length > 0 && (
                            <Fact name={<bdi>{optionName}</bdi>}>
                                {values.map(({ id, name }, index) => (
                                    <span key={id}>
                                        {index > 0 && ' · '}
                                        <bdi>{name}</bdi>
                                    </span>
                                ))}
                            </Fact>
                        )}
                    </Facts>
                </div>
            </div>
            {first?.name && (
                <Rows>
                    {colors.map(({ id, name, picture }) => (
                        <Row key={id} start={<Picture path={picture} alt="" use="thumb" />} title={<bdi>{name}</bdi>} />
                    ))}
                </Rows>
            )}
        </div>
    );
}

function History({ history }: Readonly<Pick<Product, 'history'>>) {
    const { language, translate } = useLocale();
    const shop = useShop();
    return (
        <section className="grid gap-3">
            <h2>{translate('history')}</h2>
            <ul className={rowsStyle}>
                {history.map(({ id, oldPrice, newPrice, at, by }) => (
                    <li key={id} className="py-2.5">
                        {translate('log.price', {
                            m_a: formatMoney(oldPrice, language, shop),
                            m_b: formatMoney(newPrice, language, shop),
                        })}
                        <div className="text-sm text-muted">
                            <bdi>{by}</bdi> · <DateTime at={at} />
                        </div>
                    </li>
                ))}
            </ul>
        </section>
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
                    <Link to={`/products/${param.id}/edit`} className={buttonStyle()}>
                        <Icon name="edit" />
                        {translate('edit')}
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
    const product = useLoaderData<typeof loadProduct>();
    return (
        <Page title={product.name} back={product.deleted ? '/products/deleted' : '/products'}>
            {product.deleted && (
                <Notice tone="warn" icon="trash">
                    {translate('item.deleted')}
                </Notice>
            )}
            <div
                className={`grid gap-6 ${isMain ? 'lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-8' : 'max-w-180'}`}
            >
                <Details {...product} />
                {isMain && <Actions id={product.id} deleted={product.deleted} />}
                {product.history.length > 0 && <History history={product.history} />}
            </div>
        </Page>
    );
}
