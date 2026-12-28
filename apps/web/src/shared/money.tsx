import { useLocale, useShop, type ShopDetails } from './context.tsx';

export type Currency = Pick<ShopDetails, 'currency' | 'currencyDecimals'>;

type MoneyStyle = 'currency' | 'decimal';

function moneyFormat(language: string, { currency, currencyDecimals }: Currency, style: MoneyStyle = 'currency') {
    return new Intl.NumberFormat(language, {
        style,
        currency,
        numberingSystem: 'latn',
        minimumFractionDigits: currencyDecimals,
        maximumFractionDigits: currencyDecimals,
    });
}

export function formatMoney(amount: number, language: string, currency: Currency, style?: MoneyStyle) {
    return moneyFormat(language, currency, style).format(amount / 10 ** currency.currencyDecimals);
}

export function currencySymbol(language: string, currency: Currency) {
    const parts = moneyFormat(language, currency).formatToParts(0);
    return parts.find((part) => part.type === 'currency')?.value ?? currency.currency;
}

interface MoneyProps {
    readonly amount: number;
    readonly style?: MoneyStyle;
    readonly className?: string;
}

export function Money({ amount, style, className = '' }: MoneyProps) {
    const { language } = useLocale();
    const shop = useShop();
    // Browsers write some currencies differently. The store keeps the text that the server wrote.
    return (
        <bdi suppressHydrationWarning className={`whitespace-nowrap tabular-nums ${className}`}>
            {formatMoney(amount, language, shop, style)}
        </bdi>
    );
}
