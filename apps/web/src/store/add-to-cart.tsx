import { useState } from 'react';
import { Button, buttonStyle } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import { Notice } from '../shared/notice.tsx';
import type { Product } from './api.ts';
import { addToCart, canAdd } from './cart.ts';
import { useCart } from './use-cart.ts';

interface AddToCartProps {
    readonly variant: Product['variants'][number];
}

function focus(link: HTMLAnchorElement | null) {
    link?.focus();
}

export function AddToCart({ variant }: AddToCartProps) {
    const translate = useTranslate();
    const cart = useCart();
    const [result, setResult] = useState<'added' | 'failed' | null>(null);
    if (variant.left === 0) return <Button disabled>{translate('store.out')}</Button>;

    const isAdded = result === 'added' && cart?.some(({ variantId }) => variantId === variant.id);
    if (isAdded || (cart && !canAdd(cart, variant))) {
        return (
            <a ref={isAdded ? focus : undefined} href="/cart" className={buttonStyle()}>
                <Icon name="cart" />
                {translate(isAdded ? 'product.added' : 'cart.open')}
            </a>
        );
    }
    return (
        <>
            {result === 'failed' && <Notice tone="danger">{translate('cart.unsaved')}</Notice>}
            <Button
                kind="primary"
                disabled={!cart}
                onClick={() => {
                    setResult(addToCart(variant) ? 'added' : 'failed');
                }}
            >
                <Icon name="cart" />
                {translate('product.add')}
            </Button>
        </>
    );
}
