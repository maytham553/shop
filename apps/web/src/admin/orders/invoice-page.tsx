import { useLoaderData } from 'react-router';
import { Button } from '../../shared/button.tsx';
import { LocaleContext, useTranslate } from '../../shared/context.tsx';
import { Fact, Facts } from '../../shared/facts.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { Picture } from '../../shared/picture.tsx';
import { VariantName } from '../../shared/variant-name.tsx';
import { Page } from '../page.tsx';
import { QrCode } from '../qr-code.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { invoiceAmounts, invoiceDate, invoiceText } from './invoice-text.ts';
import type { Invoice, Order } from './load.ts';
import { Paper } from './paper.tsx';

function Heading({ order, shop }: Readonly<Pick<Invoice, 'order' | 'shop'>>) {
    const isReceipt = shop.invoicePaper === 'receipt';
    return (
        <header className={isReceipt ? 'grid justify-items-center gap-3 text-center' : 'flex justify-between gap-4'}>
            <div className={`grid content-start gap-1 ${isReceipt ? 'justify-items-center' : 'justify-items-start'}`}>
                {shop.logo ? (
                    <Picture path={shop.logo} alt={shop.name} use="logo" />
                ) : (
                    <div className="text-xl font-semibold wrap-anywhere">
                        <bdi>{shop.name}</bdi>
                    </div>
                )}
                <bdi dir="ltr" className="text-muted tabular-nums">
                    +{shop.whatsapp}
                </bdi>
            </div>
            <QrCode
                text={`${location.origin}/admin/orders/${String(order.id)}`}
                className={`flex-none ${isReceipt ? 'size-[34mm]' : 'size-28'}`}
            />
        </header>
    );
}

function Details({ order, shop }: Readonly<Pick<Invoice, 'order' | 'shop'>>) {
    const translate = useTranslate();
    const { id, phone, place } = order;
    return (
        <section className="mt-6 grid justify-items-start gap-1">
            <div className="font-semibold">{translate('order.n', { n: `#${String(id)}` })}</div>
            <bdi dir="ltr" className="tabular-nums">
                {invoiceDate(order, shop.timeZone)}
            </bdi>
            {phone && (
                <bdi dir="ltr" className="tabular-nums">
                    {phone}
                </bdi>
            )}
            {place && (
                <p className="wrap-anywhere whitespace-pre-line">
                    <bdi>{place}</bdi>
                </p>
            )}
        </section>
    );
}

function Lines({ lines }: Readonly<Pick<Order, 'lines'>>) {
    const translate = useTranslate();
    return (
        <table className="mt-6 w-full">
            <thead>
                <tr className="border-b border-line text-muted">
                    <th className="py-2 text-start font-medium">{translate('item')}</th>
                    <th className="px-2 py-2 text-end font-medium">{translate('qty')}</th>
                    <th className="py-2 text-end font-medium">{translate('amount')}</th>
                </tr>
            </thead>
            <tbody>
                {lines.map(({ variantId, name, label, price, quantity }) => (
                    <tr key={variantId} className="break-inside-avoid border-b border-line align-top">
                        <td className="py-2">
                            <VariantName name={name} label={label} />
                        </td>
                        <td className="px-2 py-2 text-end tabular-nums">{quantity}</td>
                        <td className="py-2 text-end">
                            <Money amount={price * quantity} />
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function Amounts({ order }: Readonly<Pick<Invoice, 'order'>>) {
    const translate = useTranslate();
    return (
        <div className="mt-4 break-inside-avoid">
            <Facts>
                {invoiceAmounts(order).map(({ name, amount }) => (
                    <Fact key={name} name={translate(name)} strong={name === 'total'}>
                        <Money amount={amount} />
                    </Fact>
                ))}
            </Facts>
        </div>
    );
}

async function share(text: string) {
    try {
        await navigator.share({ text });
    } catch (error) {
        const isClosed = error instanceof DOMException && error.name === 'AbortError';
        if (!isClosed) throw error;
    }
}

export function InvoicePage() {
    const translate = useTranslate();
    const invoice = useLoaderData<unknown>() as Invoice;
    const sharing = useSaving();
    const { order, shop, locale } = invoice;
    return (
        <Page title={translate('invoice')} back={`/orders/${String(order.id)}`} narrow>
            <LocaleContext value={locale}>
                <Paper size={shop.invoicePaper} language={locale.language} dir={locale.dir}>
                    <Heading order={order} shop={shop} />
                    <Details order={order} shop={shop} />
                    <Lines lines={order.lines} />
                    <Amounts order={order} />
                </Paper>
            </LocaleContext>
            <div className="grid gap-3 print:hidden">
                <div className="grid auto-cols-fr grid-flow-col gap-3">
                    <Button
                        kind="primary"
                        onClick={() => {
                            print();
                        }}
                    >
                        <Icon name="print" />
                        {translate('print')}
                    </Button>
                    {'share' in navigator && (
                        <Button
                            disabled={sharing.busy}
                            onClick={() => void sharing.run(() => share(invoiceText(invoice)))}
                        >
                            <Icon name="share" />
                            {translate('share')}
                        </Button>
                    )}
                </div>
                <ErrorNotice error={sharing.error} />
            </div>
        </Page>
    );
}
