import type { ReactNode } from 'react';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import { currencySymbol, Money } from '../../shared/money.tsx';

interface ReportTableProps {
    readonly title: string;
    readonly children: ReactNode;
}

export function ReportTable({ title, children }: ReportTableProps) {
    const translate = useTranslate();
    const { language } = useLocale();
    const currency = currencySymbol(language, useShop());
    return (
        <div className="rounded-lg bg-paper px-4 py-2 max-[22rem]:px-2 md:px-6">
            <table className="w-full table-fixed">
                <thead className="text-sm text-muted">
                    <tr>
                        <th scope="col" className="w-[19%] py-2.5 text-start font-normal">
                            {title} <bdi>({currency})</bdi>
                        </th>
                        <th scope="col" className="py-2.5 ps-3 text-end font-normal">
                            {translate('rep.today')}
                        </th>
                        <th scope="col" className="py-2.5 ps-3 text-end font-normal">
                            {translate('rep.month')}
                        </th>
                        <th scope="col" className="py-2.5 ps-3 text-end font-normal">
                            {translate('rep.last')}
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-line text-[0.9375rem] max-[25rem]:text-[0.8125rem] md:text-base">
                    {children}
                </tbody>
            </table>
        </div>
    );
}

interface ReportRowProps {
    readonly name: ReactNode;
    readonly today: ReactNode;
    readonly month: ReactNode;
    readonly lastMonth: ReactNode;
}

export function ReportRow({ name, today, month, lastMonth }: ReportRowProps) {
    return (
        <tr>
            <th scope="row" className="py-3 text-start font-normal wrap-anywhere">
                {name}
            </th>
            <td className="py-3 text-end font-semibold tabular-nums md:text-lg">{today}</td>
            <td className="py-3 text-end text-muted tabular-nums">{month}</td>
            <td className="py-3 text-end text-muted tabular-nums">{lastMonth}</td>
        </tr>
    );
}

interface AmountRowProps {
    readonly name: ReactNode;
    readonly today: number;
    readonly month: number;
    readonly lastMonth: number;
}

export function AmountRow({ name, today, month, lastMonth }: AmountRowProps) {
    return (
        <ReportRow
            name={name}
            today={<Money amount={today} style="decimal" />}
            month={<Money amount={month} style="decimal" />}
            lastMonth={<Money amount={lastMonth} style="decimal" />}
        />
    );
}
