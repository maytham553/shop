import { useSyncExternalStore } from 'react';
import { cartText, parseCart, subscribeToCart } from './cart.ts';

export function useCart() {
    const text = useSyncExternalStore(subscribeToCart, cartText, () => null);
    return text === null ? null : parseCart(text);
}
