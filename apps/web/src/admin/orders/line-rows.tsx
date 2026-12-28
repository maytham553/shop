import { Badge } from '../../shared/badge.tsx';
import { Button } from '../../shared/button.tsx';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { formatMoney, Money } from '../../shared/money.tsx';
import { Picture } from '../../shared/picture.tsx';
import { Rows } from '../rows.tsx';
import { canSell, type DraftLine } from './draft.ts';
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
            {wanted > variant.left && <div>{translate('order.line.less', { n: wanted, m: variant.left })}</div>}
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
    return (
        <li className="flex items-start gap-3 py-3">
            <div className={canSell(variant) ? '' : 'opacity-45'}>
                <Picture path={variant.picture} alt="" use="thumb" />
            </div>
            <div className="grid min-w-0 flex-1 gap-0.5">
                <VariantName name={variant.name} label={variant.label} />
                <div>
                    <Problem {...line} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                    {canSell(variant) ? (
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
