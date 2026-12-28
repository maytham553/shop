import { goodsPrice, type Shop } from '@shop/contracts';
import type { Locale } from '../shared/locale.ts';
import { formatMoney, type Currency } from '../shared/money.tsx';

// WhatsApp publishes no limit. A longer address may be cut, and the order link stands at its end.
const longestAddress = 8000;

interface MessageLine {
    readonly name: string;
    readonly label: string;
    readonly price: number;
    readonly quantity: number;
}

interface Order {
    readonly shop: Pick<Shop, 'whatsapp' | 'deliveryFee'> & Currency;
    readonly locale: Locale;
    readonly lines: MessageLine[];
    readonly orderAddress: string;
}

function messageText({ shop, locale: { language, translate }, lines, orderAddress }: Order, shown: number) {
    const money = (amount: number) => formatMoney(amount, language, shop);
    const goods = goodsPrice(lines);
    const products = lines
        .slice(0, shown)
        .map(
            ({ name, label, price, quantity }) =>
                `${String(quantity)} × ${[name, label].filter(Boolean).join(' · ')}\n${money(price * quantity)}`,
        );
    const others = lines.length - shown;
    const fee = shop.deliveryFee > 0 ? `${translate('delivery')}: ${money(shop.deliveryFee)}\n` : '';
    return [
        translate('wa.hello'),
        ...products,
        ...(others > 0 ? [translate('wa.others', { n: others })] : []),
        `${fee}${translate('total')}: ${money(goods + shop.deliveryFee)}`,
        `${translate('wa.link')}\n${orderAddress}`,
    ].join('\n\n');
}

export function whatsappAddress(order: Order) {
    const addressShowing = (shown: number) =>
        `https://wa.me/${order.shop.whatsapp}?text=${encodeURIComponent(messageText(order, shown))}`;
    let shown = order.lines.length;
    while (shown > 0 && addressShowing(shown).length > longestAddress) shown -= 1;
    return addressShowing(shown);
}
