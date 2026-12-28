import { cartLimits, goodsPrice, type Shop } from '@shop/contracts';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Badge } from '../shared/badge.tsx';
import { Button, buttonStyle } from '../shared/button.tsx';
import { useLocale, useTranslate, type ShopDetails } from '../shared/context.tsx';
import { Fact, Facts } from '../shared/facts.tsx';
import { Money } from '../shared/money.tsx';
import { Notice } from '../shared/notice.tsx';
import { LoadError, PageMessage } from '../shared/page-message.tsx';
import { Picture } from '../shared/picture.tsx';
import { splitStyle } from '../shared/split.ts';
import { Stepper } from '../shared/stepper.tsx';
import { VariantName } from '../shared/variant-name.tsx';
import { storeApi, type CartVariant } from './api.ts';
import { changeQuantity, clearCart, isCartSent, linkToSend, showCartCount, subscribeToCart } from './cart.ts';
import { whatsappAddress } from './message.ts';
import { useCart } from './use-cart.ts';

const api = storeApi((path) => fetch(path));

interface Line {
    readonly variant: CartVariant;
    readonly saved: number;
    readonly quantity: number;
}

interface CartRowProps extends Line {
    readonly onRemove: () => void;
}

function CartRow({ variant, saved, quantity, onRemove }: CartRowProps) {
    const translate = useTranslate();
    const isSoldOut = quantity === 0;

    function change(changed: number) {
        changeQuantity(variant.id, changed);
        if (changed === 0) onRemove();
    }

    return (
        <li className="flex items-start gap-3 py-3">
            <div className={isSoldOut ? 'opacity-45' : ''}>
                <Picture path={variant.picture} alt="" use="thumb" />
            </div>
            <div className="grid min-w-0 flex-1 gap-0.5">
                <VariantName name={variant.name} label={variant.label} />
                {!isSoldOut && quantity < saved && (
                    <span className="text-sm text-danger">{translate('cart.less', { n: quantity })}</span>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    {isSoldOut ? (
                        <>
                            <Badge tone="danger">{translate('store.out')}</Badge>
                            <Button
                                onClick={() => {
                                    change(0);
                                }}
                            >
                                {translate('remove')}
                            </Button>
                        </>
                    ) : (
                        <>
                            <Stepper
                                name={[variant.name, variant.label].filter(Boolean).join(' · ')}
                                value={quantity}
                                max={variant.left}
                                onChange={change}
                            />
                            <Money amount={variant.price * quantity} className="font-semibold" />
                        </>
                    )}
                </div>
            </div>
        </li>
    );
}

const bone = 'animate-pulse rounded-md bg-fill motion-reduce:animate-none';

function LoadingRow() {
    return (
        <li className="flex items-start gap-3 py-3">
            <div className={`size-16 ${bone}`} />
            <div className="grid flex-1 gap-3 py-1">
                <div className={`h-4 w-1/2 ${bone}`} />
                <div className={`h-11 w-30 ${bone}`} />
            </div>
        </li>
    );
}

function SentNotice() {
    const translate = useTranslate();
    return (
        <Notice icon="info">
            <span>{translate('cart.sent')}</span>
            <Button onClick={clearCart}>{translate('cart.clear')}</Button>
        </Notice>
    );
}

type CartShop = ShopDetails & Pick<Shop, 'whatsapp' | 'deliveryFee'>;

interface PaymentProps {
    readonly shop: CartShop;
    readonly siteUrl: string;
    readonly lines: Line[];
}

function Payment({ shop, siteUrl, lines }: PaymentProps) {
    const locale = useLocale();
    const { translate } = locale;
    const priced = lines.map(({ variant, quantity }) => ({ ...variant, quantity }));
    const goods = goodsPrice(priced);

    function buy() {
        const link = linkToSend(lines.map(({ variant, quantity }) => ({ variantId: variant.id, quantity })));
        location.assign(whatsappAddress({ shop, locale, lines: priced, orderAddress: `${siteUrl}/admin/new?${link}` }));
    }

    return (
        <div className="sticky bottom-3 grid gap-3 self-start rounded-lg bg-ground px-4 py-5 shadow-[0_0_0_1rem_var(--color-page)] md:static md:p-6 md:shadow-none">
            <Facts>
                <Fact name={translate('goods')}>
                    <Money amount={goods} />
                </Fact>
                {shop.deliveryFee > 0 && (
                    <Fact name={translate('delivery')}>
                        <Money amount={shop.deliveryFee} />
                    </Fact>
                )}
                <Fact name={translate('total')} strong>
                    <Money amount={goods + shop.deliveryFee} />
                </Fact>
            </Facts>
            <Button kind="primary" onClick={buy}>
                {translate('cart.buy')}
            </Button>
            <p className="text-sm text-muted">{translate('cart.hint')}</p>
        </div>
    );
}

export interface CartIslandData {
    readonly shop: CartShop;
    readonly picturesUrl: string;
    readonly siteUrl: string;
}

export function CartView({ shop, siteUrl }: Omit<CartIslandData, 'picturesUrl'>) {
    const translate = useTranslate();
    const cart = useCart() ?? [];
    const isSent = useSyncExternalStore(subscribeToCart, isCartSent);
    const [variants, setVariants] = useState<CartVariant[]>([]);
    const [hasFailed, setHasFailed] = useState(false);
    const title = useRef<HTMLHeadingElement>(null);

    const missingIds = cart
        .map(({ variantId }) => variantId)
        .filter((id) => variants.every((variant) => variant.id !== id))
        .join(',');
    useEffect(() => {
        if (!missingIds || hasFailed) return;
        let isCurrent = true;
        api.cartVariants(missingIds)
            .then(({ variants: loaded }) => {
                if (!isCurrent) return;
                setVariants((known) => [...known, ...loaded]);
                for (const id of missingIds.split(',').map(Number)) {
                    if (loaded.every((variant) => variant.id !== id)) changeQuantity(id, 0);
                }
            })
            .catch(() => {
                if (isCurrent) setHasFailed(true);
            });
        return () => {
            isCurrent = false;
        };
    }, [missingIds, hasFailed]);

    const lines = cart.flatMap(({ variantId, quantity }) => {
        const variant = variants.find(({ id }) => id === variantId);
        return variant ? [{ variant, saved: quantity, quantity: Math.min(quantity, variant.left) }] : [];
    });
    const toBuy = lines.filter(({ quantity }) => quantity > 0);
    useLayoutEffect(() => {
        showCartCount(missingIds ? cart : toBuy.map(({ variant, quantity }) => ({ variantId: variant.id, quantity })));
    });

    if (cart.length === 0) {
        return (
            <PageMessage icon="cart" title={translate('cart.empty')}>
                <a href="/" className={buttonStyle('primary')}>
                    {translate('store.all')}
                </a>
            </PageMessage>
        );
    }
    if (missingIds && hasFailed) {
        return (
            <LoadError
                onRetry={() => {
                    setHasFailed(false);
                }}
            />
        );
    }
    return (
        <>
            <h1 ref={title} tabIndex={-1}>
                {translate('cart.title')}
            </h1>
            {isSent && <SentNotice />}
            {cart.length === cartLimits.variants && (
                <Notice icon="info">{translate('cart.full', { n: cartLimits.variants })}</Notice>
            )}
            <div className={splitStyle}>
                <ul>
                    {missingIds
                        ? cart.map(({ variantId }) => <LoadingRow key={variantId} />)
                        : lines.map((line) => (
                              <CartRow
                                  key={line.variant.id}
                                  {...line}
                                  onRemove={() => {
                                      title.current?.focus({ preventScroll: true });
                                  }}
                              />
                          ))}
                </ul>
                {!missingIds && toBuy.length > 0 && <Payment shop={shop} siteUrl={siteUrl} lines={toBuy} />}
            </div>
        </>
    );
}
