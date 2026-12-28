import { dayAndTime } from '../../shared/date-time.tsx';
import { lineText } from '../../shared/line-text.ts';
import type { TextKey } from '../../shared/locale.ts';
import { formatMoney } from '../../shared/money.tsx';
import type { Invoice, Order } from './load.ts';

export function invoiceDate({ history }: Pick<Order, 'history'>, timeZone: string) {
    const created = history.find(({ kind }) => kind === 'created');
    if (!created) throw new Error('The order has no first entry');
    const { day, time } = dayAndTime(new Date(created.at), timeZone);
    return `${day} ${time}`;
}

type Amounts = Pick<Order, 'kind' | 'goods' | 'discount' | 'deliveryFee' | 'total'>;

export function invoiceAmounts({ kind, goods, discount, deliveryFee, total }: Amounts) {
    const isDelivery = kind === 'delivery';
    const amounts: { name: TextKey; amount: number }[] = [];
    if (isDelivery || discount > 0) amounts.push({ name: 'goods', amount: goods });
    if (discount > 0) amounts.push({ name: 'order.discount', amount: discount });
    if (isDelivery) amounts.push({ name: 'delivery', amount: deliveryFee });
    return [...amounts, { name: 'total' as const, amount: total }];
}

export function invoiceText({ order, shop, locale: { language, translate } }: Invoice) {
    const money = (amount: number) => formatMoney(amount, language, shop);
    return [
        `${shop.name}\n${translate('order.n', { n: order.id })}\n${invoiceDate(order, shop.timeZone)}`,
        ...order.lines.map((line) => lineText(line, money)),
        invoiceAmounts(order)
            .map(({ name, amount }) => `${translate(name)}: ${money(amount)}`)
            .join('\n'),
    ].join('\n\n');
}
