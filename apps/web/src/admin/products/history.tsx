import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { DateTime } from '../../shared/date-time.tsx';
import { formatMoney } from '../../shared/money.tsx';
import { HistoryItem } from '../history-item.tsx';
import { LongRows } from '../long-rows.tsx';
import { useIsMain } from '../user.ts';
import { loadHistory, type HistoryRow } from './load.ts';

function signed(quantity: number) {
    return `${quantity > 0 ? '+' : '−'}${String(Math.abs(quantity))}`;
}

type RowOf<Kind extends HistoryRow['kind']> = Extract<HistoryRow, { kind: Kind }>;

interface StockInProps {
    readonly productId: number;
    readonly row: RowOf<'in'>;
}

function StockIn({ productId, row }: StockInProps) {
    const { language, translate } = useLocale();
    const shop = useShop();
    const isMain = useIsMain();
    return (
        <>
            {translate('log.in')}
            {row.price !== undefined && (
                <span className="text-muted">
                    {' '}
                    {translate('log.at', { m_a: formatMoney(row.price, language, shop) })}
                </span>
            )}
            {row.lines.map(
                ({ variantId, label, quantity }) =>
                    label && (
                        <div key={variantId} className="text-sm">
                            <bdi>
                                {quantity} × {label}
                            </bdi>
                        </div>
                    ),
            )}
            {row.note && (
                <div className="text-sm">
                    <bdi>{row.note}</bdi>
                </div>
            )}
            {isMain && (
                <div>
                    <Link
                        to={`/products/${String(productId)}/stock/${String(row.id)}`}
                        className="inline-flex min-h-12 items-center font-medium text-accent"
                    >
                        {translate('price.fix')}
                    </Link>
                </div>
            )}
        </>
    );
}

interface MoveProps {
    readonly row: RowOf<'sale' | 'return' | 'fix'>;
}

function Move({ row }: MoveProps) {
    const translate = useTranslate();
    const { kind, orderNumber, label, note } = row;
    return (
        <>
            {translate(`log.${kind}`)}{' '}
            {orderNumber !== null && (
                <Link to={`/orders/${String(orderNumber)}`} className="font-medium text-accent">
                    <bdi dir="ltr">#{orderNumber}</bdi>
                </Link>
            )}
            {(label || note) && (
                <div className="text-sm">
                    <bdi>{label}</bdi> {note && <bdi>({note})</bdi>}
                </div>
            )}
        </>
    );
}

interface PriceChangeProps {
    readonly row: RowOf<'price' | 'wholesale'>;
}

function PriceChange({ row }: PriceChangeProps) {
    const { language, translate } = useLocale();
    const shop = useShop();
    return (
        <>
            {translate(`log.${row.kind}`, {
                m_a: formatMoney(row.oldPrice, language, shop),
                m_b: formatMoney(row.newPrice, language, shop),
            })}
            {row.kind === 'wholesale' && (
                <div className="text-sm">
                    {translate('log.in')} <DateTime at={row.batchAt} />
                </div>
            )}
        </>
    );
}

function describe(row: HistoryRow, productId: number): ReactNode {
    switch (row.kind) {
        case 'in':
            return <StockIn productId={productId} row={row} />;
        case 'sale':
        case 'return':
        case 'fix':
            return <Move row={row} />;
        case 'price':
        case 'wholesale':
            return <PriceChange row={row} />;
    }
}

interface HistoryProps {
    readonly productId: number;
    readonly first: HistoryRow[];
}

export function History({ productId, first }: HistoryProps) {
    const translate = useTranslate();
    return (
        <section className="grid gap-3">
            <h2>{translate('history')}</h2>
            <LongRows first={first} loadAfter={(before) => loadHistory(String(productId), before)}>
                {(row) => (
                    <HistoryItem
                        key={row.id}
                        by={row.by}
                        at={row.at}
                        end={
                            'quantity' in row && (
                                <bdi dir="ltr" className="font-semibold tabular-nums">
                                    {signed(row.quantity)}
                                </bdi>
                            )
                        }
                    >
                        {describe(row, productId)}
                    </HistoryItem>
                )}
            </LongRows>
        </section>
    );
}
