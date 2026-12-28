import { cartText, parseCart, showCartCount, subscribeToCart } from './cart.ts';

function showSavedCount() {
    showCartCount(parseCart(cartText()));
}

showSavedCount();
subscribeToCart(showSavedCount);
