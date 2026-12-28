import { goodsPrice, orderLimits, phoneSchema, type OrderKind } from '@shop/contracts';
import { useState } from 'react';
import { useLoaderData, useLocation, useNavigate } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { ApiError } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { Choice } from '../../shared/choice.tsx';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { formatMoney, Money } from '../../shared/money.tsx';
import { Notice } from '../../shared/notice.tsx';
import { Fact, Facts } from '../../shared/facts.tsx';
import { Field, inputStyle, TextField } from '../field.tsx';
import { MoneyField } from '../money-field.tsx';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { splitStyle } from '../../shared/split.ts';
import { addVariant, canSell, changeQuantity, priceAfter, refreshLines } from './draft.ts';
import { LineRows } from './line-rows.tsx';
import { confirmOrder, loadVariants, type NewOrder } from './load.ts';
import { ProductSearch } from './product-search.tsx';
import type { loadNewOrder, NewOrderStart } from './start.ts';
import { UsedLink } from './used-link.tsx';

interface CustomerFieldsProps {
    readonly phone: string;
    readonly place: string;
    readonly onChange: (typed: { phone?: string; place?: string }) => void;
}

function CustomerFields({ phone, place, onChange }: CustomerFieldsProps) {
    const translate = useTranslate();
    const wrong = translate(phone.trim() ? 'order.phone.wrong' : 'order.phone.need');
    return (
        <>
            <TextField
                ref={(input) => input?.setCustomValidity(phoneSchema.safeParse(phone).success ? '' : wrong)}
                label={translate('order.phone')}
                type="tel"
                dir="ltr"
                autoComplete="off"
                value={phone}
                onChange={(event) => {
                    onChange({ phone: event.target.value });
                }}
            />
            <Field label={translate('order.place')} hint={translate('order.place.hint')}>
                {(control) => (
                    <textarea
                        dir="auto"
                        rows={3}
                        className={inputStyle}
                        maxLength={orderLimits.place}
                        value={place}
                        onChange={(event) => {
                            onChange({ place: event.target.value });
                        }}
                        {...control}
                    />
                )}
            </Field>
        </>
    );
}

interface PriceFieldProps {
    readonly disabled: boolean;
    readonly goods: number;
    readonly price: number | null;
    readonly onChange: (price: number | null) => void;
}

function PriceField({ disabled, goods, price, onChange }: PriceFieldProps) {
    const { language, translate } = useLocale();
    const shop = useShop();
    const tooHigh = price !== null && price > goods;
    return (
        <MoneyField
            label={translate('order.final')}
            hint={translate('order.final.hint')}
            error={tooHigh ? translate('order.final.high', { m: formatMoney(goods, language, shop) }) : undefined}
            required
            disabled={disabled}
            value={price}
            onChange={onChange}
        />
    );
}

const changedCodes = ['not_enough_stock', 'product_deleted', 'price_changed'];
const readingPause = 1000;

function NewOrderForm({ start }: Readonly<{ start: NewOrderStart }>) {
    const translate = useTranslate();
    const navigate = useNavigate();
    const saving = useSaving();
    const [code] = useState(start.code);
    const [lines, setLines] = useState(start.lines);
    const [kind, setKind] = useState<OrderKind>(start.link === 'none' ? 'direct' : 'delivery');
    const [customer, setCustomer] = useState({ phone: '', place: '' });
    const [discount, setDiscount] = useState<number | null>(0);
    const [fee, setFee] = useState<number | null>(start.deliveryFee);
    const [justChanged, setJustChanged] = useState(false);

    const sent = lines
        .filter(({ variant }) => canSell(variant))
        .map(({ variant, quantity }) => ({ variantId: variant.id, quantity, price: variant.price }));
    const goods = goodsPrice(sent);
    const price = priceAfter(goods, discount);
    const isDirect = kind === 'direct';

    function readOrder(): NewOrder {
        if (price === null) throw new Error('The price is missing');
        const order = { code, lines: sent, price };
        if (isDirect) return { ...order, kind };
        if (fee === null) throw new Error('The delivery fee is missing');
        return { ...order, ...customer, kind, deliveryFee: fee };
    }

    async function save() {
        try {
            const { id, repeated } = await confirmOrder(readOrder());
            await navigate(`/orders/${String(id)}`, { replace: true, state: { repeated } });
        } catch (error) {
            if (error instanceof ApiError && changedCodes.includes(error.code)) {
                const variants = await loadVariants(sent.map(({ variantId }) => variantId));
                setLines((current) => refreshLines(current, variants));
                setJustChanged(true);
                setTimeout(() => {
                    setJustChanged(false);
                }, readingPause);
            }
            throw error;
        }
    }

    return (
        <Page title={translate('order.new')} back="/orders">
            <div className={splitStyle}>
                <div className="grid content-start gap-4">
                    {start.link === 'short' && <Notice tone="warn">{translate('order.link.out')}</Notice>}
                    {start.link === 'broken' && <Notice tone="danger">{translate('order.link.broken')}</Notice>}
                    <LineRows
                        lines={lines}
                        onChange={(variantId, quantity) => {
                            saving.clear();
                            setLines(changeQuantity(lines, variantId, quantity));
                        }}
                    />
                    <ProductSearch
                        autoFocus={start.lines.length === 0}
                        canAdd={({ id, left }) =>
                            left > (lines.find(({ variant }) => variant.id === id)?.quantity ?? 0)
                        }
                        onAdd={(variant) => {
                            saving.clear();
                            setLines((current) => addVariant(current, variant));
                        }}
                    />
                </div>
                <form
                    className="grid content-start gap-6"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void saving.run(save);
                    }}
                >
                    {start.link === 'none' && (
                        <Choice
                            label={translate('order.kind')}
                            options={[
                                { value: 'direct', label: translate('order.direct') },
                                { value: 'delivery', label: translate('delivery') },
                            ]}
                            value={kind}
                            onChange={setKind}
                        />
                    )}
                    {!isDirect && (
                        <CustomerFields
                            {...customer}
                            onChange={(typed) => {
                                setCustomer({ ...customer, ...typed });
                            }}
                        />
                    )}
                    <Facts>
                        <Fact name={translate('goods')}>
                            <Money amount={goods} />
                        </Fact>
                    </Facts>
                    <PriceField
                        disabled={sent.length === 0}
                        goods={goods}
                        price={price}
                        onChange={(typed) => {
                            setDiscount(typed === null ? null : goods - typed);
                        }}
                    />
                    {price !== null && price < goods && (
                        <Facts>
                            <Fact name={translate('order.discount')}>
                                <Money amount={goods - price} />
                            </Fact>
                        </Facts>
                    )}
                    {!isDirect && <MoneyField label={translate('order.fee')} required value={fee} onChange={setFee} />}
                    <ActionBar>
                        <ErrorNotice error={saving.error} />
                        {price !== null && (
                            <Facts>
                                <Fact name={translate('total')} strong>
                                    <Money amount={price + (isDirect ? 0 : (fee ?? 0))} />
                                </Fact>
                            </Facts>
                        )}
                        <Button
                            type="submit"
                            kind="primary"
                            disabled={saving.busy || justChanged || sent.length === 0 || sent.length < lines.length}
                        >
                            {translate(isDirect ? 'order.now' : 'order.confirm')}
                        </Button>
                    </ActionBar>
                </form>
            </div>
        </Page>
    );
}

export function NewOrderPage() {
    const start = useLoaderData<typeof loadNewOrder>();
    const { key } = useLocation();
    return start.link === 'used' ? <UsedLink order={start.order} /> : <NewOrderForm key={key} start={start} />;
}
