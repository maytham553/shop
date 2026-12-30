import { stockLimits } from '@shop/contracts';
import { useState, type ReactNode } from 'react';
import { Badge } from '../../shared/badge.tsx';
import { Button } from '../../shared/button.tsx';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { formatMoney, Money } from '../../shared/money.tsx';
import { Picture } from '../../shared/picture.tsx';
import { MoneyField } from '../money-field.tsx';
import { Rows } from '../rows.tsx';
import { canSell, priceOf, type DraftLine } from './draft.ts';
import { Stepper } from '../../shared/stepper.tsx';
import { VariantName } from '../../shared/variant-name.tsx';

function Problem({ variant, quantity, asked, oldPrice }: Readonly<DraftLine>) {
    const { language, translate } = useLocale();
    const shop = useShop();
    const wanted = Math.max(asked, quantity);
    if (variant.deleted) return <Badge tone="danger">{translate('order.line.deleted')}</Badge>;
    if (variant.left === 0) return <Badge tone="danger">{translate('order.line.out')}</Badge>;
    return (
        <div className="text-sm font-semibold text-danger empty:hidden">
            {variant.left !== null && wanted > variant.left && (
                <div>{translate('order.line.less', { n: wanted, m: variant.left })}</div>
            )}
            {oldPrice !== null && variant.price !== null && oldPrice !== variant.price && (
                <div>
                    {translate('log.price', {
                        m_a: formatMoney(oldPrice, language, shop),
                        m_b: formatMoney(variant.price, language, shop),
                    })}
                </div>
            )}
        </div>
    );
}

interface ServicePriceProps {
    readonly line: DraftLine;
    readonly form: string;
    readonly onType: (price: number | null) => void;
}

export function ServicePrice({ line, form, onType }: ServicePriceProps) {
    const translate = useTranslate();
    const [refused, setRefused] = useState(false);
    return (
        <div
            role="group"
            aria-label={line.variant.name}
            className="mt-2 max-w-64"
            // Enter would confirm the whole order from here, and a direct sale cannot be edited afterwards.
            onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                event.preventDefault();
                (event.target as HTMLElement).blur();
            }}
            onInvalidCapture={() => {
                setRefused(true);
            }}
        >
            <MoneyField
                label={translate('service.price')}
                labelInside
                form={form}
                required
                error={refused && line.typedPrice === null ? translate('service.price.need') : undefined}
                value={line.typedPrice}
                onChange={(typed) => {
                    setRefused(false);
                    onType(typed);
                }}
            />
        </div>
    );
}

interface LineRowProps {
    readonly line: DraftLine;
    readonly priceField: ReactNode;
    readonly onChange: (quantity: number) => void;
}

function LineRow({ line, priceField, onChange }: LineRowProps) {
    const translate = useTranslate();
    const { variant, quantity } = line;
    const price = priceOf(line);
    return (
        <li className="flex items-start gap-3 py-3">
            <div className={canSell(line) ? '' : 'opacity-45'}>
                <Picture path={variant.picture} alt="" use="thumb" />
            </div>
            <div className="grid min-w-0 flex-1 gap-0.5">
                <VariantName name={variant.name} label={variant.label} />
                <div>
                    <Problem {...line} />
                </div>
                {priceField}
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                    {canSell(line) ? (
                        <>
                            <Stepper
                                name={[variant.name, variant.label].filter(Boolean).join(' · ')}
                                value={quantity}
                                max={variant.left ?? stockLimits.quantity}
                                onChange={onChange}
                            />
                            {price !== null && <Money amount={price * quantity} className="font-semibold" />}
                        </>
                    ) : (
                        <Button
                            onClick={() => {
                                onChange(0);
                            }}
                        >
                            {translate('remove')}
                        </Button>
                    )}
                </div>
            </div>
        </li>
    );
}

interface LineRowsProps {
    readonly lines: DraftLine[];
    readonly priceField?: (line: DraftLine) => ReactNode;
    readonly onChange: (variantId: number, quantity: number) => void;
}

export function LineRows({ lines, priceField, onChange }: LineRowsProps) {
    if (lines.length === 0) return null;
    return (
        <Rows>
            {lines.map((line) => (
                <LineRow
                    key={line.variant.id}
                    line={line}
                    priceField={line.variant.kind === 'service' && canSell(line) && priceField?.(line)}
                    onChange={(quantity) => {
                        onChange(line.variant.id, quantity);
                    }}
                />
            ))}
        </Rows>
    );
}
