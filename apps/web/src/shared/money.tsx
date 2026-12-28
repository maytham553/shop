import { useLocale, useShop, type ShopDetails } from './context.tsx';

export type Currency = Pick<ShopDetails, 'currency' | 'currencyDecimals'>;

function moneyFormat(language: string, { currency, currencyDecimals }: Currency) {
    return new Intl.NumberFormat(language, {
        style: 'currency',
        currency,
        numberingSystem: 'latn',
        minimumFractionDigits: currencyDecimals,
        maximumFractionDigits: currencyDecimals,
    });
}

export function formatMoney(amount: number, language: string, currency: Currency) {
    return moneyFormat(language, currency).format(amount / 10 ** currency.currencyDecimals);
}

export function currencySymbol(language: string, currency: Currency) {
    const parts = moneyFormat(language, currency).formatToParts(0);
    return parts.find((part) => part.type === 'currency')?.value ?? currency.currency;
}

interface MoneyProps {
    readonly amount: number;
    readonly className?: string;
}

export function Money({ amount, className = '' }: MoneyProps) {
    const { language } = useLocale();
    const shop = useShop();
    // Browsers write some currencies differently. The store keeps the text that the server wrote.
    return (
        <bdi suppressHydrationWarning className={`whitespace-nowrap tabular-nums ${className}`}>
            {formatMoney(amount, language, shop)}
        </bdi>
    );
}
