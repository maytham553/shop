import { goodsPrice, orderLimits, phoneSchema, type OrderKind } from '@shop/contracts';
import { useId, useState, type ReactNode } from 'react';
import { ActionBar } from '../../shared/action-bar.tsx';
import { ApiError } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { Choice } from '../../shared/choice.tsx';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { formatMoney, Money } from '../../shared/money.tsx';
import { Fact, Facts } from '../../shared/facts.tsx';
import { piecesText } from '../../shared/line-text.ts';
import { Field, inputStyle, TextField } from '../field.tsx';
import { MoneyField } from '../money-field.tsx';
import { Page } from '../page.tsx';
import { usePauseAfter } from '../pause.ts';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { ScanButton } from '../scan/scanner.tsx';
import { splitStyle } from '../../shared/split.ts';
import {
    addVariant,
    allPriced,
    canAdd,
    changeQuantity,
    linesToSend,
    piecesOf,
    priceAfter,
    refreshLines,
    withHeldPieces,
    typePrice,
    type DraftLine,
    type PricedLine,
} from './draft.ts';
import { LineRows, ServicePrice } from './line-rows.tsx';
import { findScannedVariant, findVariants, loadVariants, type Order, type SaleVariant } from './load.ts';
import { ProductSearch } from './product-search.tsx';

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

interface OrderFormProps {
    readonly title: string;
    readonly back: string;
    readonly start: {
        lines: DraftLine[];
        kind: OrderKind;
        customer: { phone: string; place: string };
        discount: number;
        deliveryFee: number;
    };
    readonly held?: Order['lines'];
    readonly canChooseKind: boolean;
    readonly saveText: 'order.confirm' | 'save';
    readonly notice?: ReactNode;
    readonly onSave: (order: FilledOrder) => Promise<void>;
}

export interface FilledOrder {
    lines: PricedLine[];
    price: number;
    kind: OrderKind;
    phone: string;
    place: string;
    deliveryFee: number;
}

export function OrderForm({ title, back, start, held = [], canChooseKind, saveText, notice, onSave }: OrderFormProps) {
    const translate = useTranslate();
    const formId = useId();
    const saving = useSaving();
    const [lines, setLines] = useState(start.lines);
    const [kind, setKind] = useState(start.kind);
    const [customer, setCustomer] = useState(start.customer);
    const [discount, setDiscount] = useState<number | null>(start.discount);
    const [fee, setFee] = useState<number | null>(start.deliveryFee);
    const [refreshes, setRefreshes] = useState(0);
    const paused = usePauseAfter(refreshes);

    const sent = linesToSend(lines);
    const goods = allPriced(sent) ? goodsPrice(sent) : null;
    const price = goods === null ? null : priceAfter(goods, discount);
    const isDirect = kind === 'direct';
    const deliveryFee = isDirect ? 0 : fee;

    function asAvailable(variant: SaleVariant) {
        return withHeldPieces(held, variant);
    }

    function add(variant: SaleVariant) {
        saving.clear();
        setLines((current) => addVariant(current, variant));
    }

    function changeLine(variantId: number, quantity: number) {
        saving.clear();
        setLines((current) => changeQuantity(current, variantId, quantity));
    }

    async function save() {
        try {
            if (!allPriced(sent) || price === null || deliveryFee === null) throw new Error('An amount is missing');
            await onSave({ lines: sent, price, kind, ...customer, deliveryFee });
        } catch (error) {
            if (error instanceof ApiError && changedCodes.includes(error.code)) {
                const variants = await loadVariants(sent.map(({ variantId }) => variantId));
                setLines((current) => refreshLines(current, variants.map(asAvailable)));
                setRefreshes((count) => count + 1);
            }
            throw error;
        }
    }

    return (
        <Page title={title} back={back}>
            <div className={splitStyle}>
                <div className="grid content-start gap-4">
                    {notice}
                    <LineRows
                        lines={lines}
                        onChange={changeLine}
                        priceField={(line) => (
                            <ServicePrice
                                line={line}
                                form={formId}
                                onType={(price) => {
                                    saving.clear();
                                    setLines((current) => typePrice(current, line.variant.id, price));
                                }}
                            />
                        )}
                    />
                    <ProductSearch
                        autoFocus={start.lines.length === 0}
                        find={async (typed) => {
                            const { variants, hasMore } = await findVariants(typed);
                            return { variants: variants.map(asAvailable), hasMore };
                        }}
                        canAdd={(variant) => canAdd(lines, variant)}
                        onAdd={add}
                    >
                        <ScanButton
                            kind="icon"
                            closeText="scan.search"
                            find={async (text) => {
                                const variant = await findScannedVariant(text);
                                return variant && asAvailable(variant);
                            }}
                            onFound={(variant) => {
                                if (!variant) return { refused: 'scan.unknown' };
                                if (!canAdd(lines, variant)) return { refused: 'error.not_enough_stock' };
                                add(variant);
                                return { added: piecesText({ ...variant, quantity: piecesOf(lines, variant.id) + 1 }) };
                            }}
                        >
                            <LineRows lines={lines} onChange={changeLine} />
                        </ScanButton>
                    </ProductSearch>
                </div>
                <form
                    id={formId}
                    className="grid content-start gap-6"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void saving.run(save);
                    }}
                >
                    {canChooseKind && (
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
                    {goods !== null && (
                        <>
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
                        </>
                    )}
                    {!isDirect && <MoneyField label={translate('order.fee')} required value={fee} onChange={setFee} />}
                    <ActionBar>
                        <ErrorNotice error={saving.error} />
                        {price !== null && (
                            <Facts>
                                <Fact name={translate('total')} strong>
                                    <Money amount={price + (deliveryFee ?? 0)} />
                                </Fact>
                            </Facts>
                        )}
                        <Button
                            type="submit"
                            kind="primary"
                            disabled={saving.busy || paused || sent.length === 0 || sent.length < lines.length}
                        >
                            {translate(isDirect ? 'order.now' : saveText)}
                        </Button>
                    </ActionBar>
                </form>
            </div>
        </Page>
    );
}
