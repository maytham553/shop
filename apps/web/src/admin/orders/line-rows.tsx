import { Badge } from '../../shared/badge.tsx';
import { Button } from '../../shared/button.tsx';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { formatMoney, Money } from '../../shared/money.tsx';
import { Picture } from '../../shared/picture.tsx';
import { Rows } from '../rows.tsx';
import type { DraftLine } from './draft.ts';
import { Stepper } from './stepper.tsx';

function Problem({ variant, quantity, oldPrice }: Readonly<DraftLine>) {
    const { language, translate } = useLocale();
    const shop = useShop();
    if (variant.deleted) return <Badge tone="danger">{translate('order.line.deleted')}</Badge>;
    if (variant.left === 0) return <Badge tone="danger">{translate('order.line.out')}</Badge>;
    return (
        <div className="text-sm font-semibold text-danger empty:hidden">
            {quantity > variant.left && <div>{translate('order.line.less', { n: quantity, m: variant.left })}</div>}
            {oldPrice !== null && oldPrice !== variant.price && (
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

interface LineRowProps {
    readonly line: DraftLine;
    readonly onChange: (quantity: number) => void;
}

function LineRow({ line, onChange }: LineRowProps) {
    const translate = useTranslate();
    const { variant, quantity } = line;
    const canSell = !variant.deleted && variant.left > 0;
    return (
        <li className="flex items-start gap-3 py-3">
            <Picture path={variant.picture} alt="" use="thumb" />
            <div className="grid min-w-0 flex-1 gap-0.5">
                <div className="font-medium wrap-anywhere">
                    <bdi>{variant.name}</bdi>
                </div>
                {variant.label && (
                    <div className="wrap-anywhere text-muted">
                        <bdi>{variant.label}</bdi>
                    </div>
                )}
                <div>
                    <Problem {...line} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                    {canSell ? (
                        <>
                            <Stepper
                                name={[variant.name, variant.label].filter(Boolean).join(' · ')}
                                value={quantity}
                                max={variant.left}
                                onChange={onChange}
                            />
                            <Money amount={variant.price * quantity} className="font-semibold" />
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
    readonly onChange: (variantId: number, quantity: number) => void;
}

export function LineRows({ lines, onChange }: LineRowsProps) {
    if (lines.length === 0) return null;
    return (
        <Rows>
            {lines.map((line) => (
                <LineRow
                    key={line.variant.id}
                    line={line}
                    onChange={(quantity) => {
                        onChange(line.variant.id, quantity);
                    }}
                />
            ))}
        </Rows>
    );
}
