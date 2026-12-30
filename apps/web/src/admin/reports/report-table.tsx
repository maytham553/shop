import type { ReactNode } from 'react';
import { useLocale, useShop, useTranslate } from '../../shared/context.tsx';
import type { TextKey } from '../../shared/locale.ts';
import { currencySymbol, Money } from '../../shared/money.tsx';

interface ReportTableProps {
    readonly title: string;
    readonly columns: readonly TextKey[];
    readonly children: ReactNode;
}

export function ReportTable({ title, columns, children }: ReportTableProps) {
    const translate = useTranslate();
    const { language } = useLocale();
    const currency = currencySymbol(language, useShop());
    return (
        <div className="rounded-lg bg-paper px-4 py-2 max-[22rem]:px-2 md:px-6">
            <table className="w-full table-fixed">
                <thead className="text-sm text-muted max-[22rem]:text-xs">
                    <tr>
                        <th
                            scope="col"
                            className={`py-2.5 text-start font-normal ${columns.length === 2 ? 'w-[34%]' : 'w-[22%] md:w-[26%]'}`}
                        >
                            {title} <bdi>({currency})</bdi>
                        </th>
                        {columns.map((column) => (
                            <th key={column} scope="col" className="py-2.5 ps-2 text-end font-normal">
                                {translate(column)}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-line text-[min(0.875rem,3.4vw)] md:text-base">{children}</tbody>
            </table>
        </div>
    );
}

interface ReportRowProps {
    readonly name: ReactNode;
    readonly values: readonly number[];
    readonly money?: boolean;
    readonly result?: boolean;
}

export function ReportRow({ name, values, money = true, result = false }: ReportRowProps) {
    const line = result ? 'border-t border-muted' : '';
    const later = result ? 'font-semibold' : 'text-muted';
    return (
        <tr>
            <th
                scope="row"
                className={`py-3 text-start wrap-anywhere ${result ? 'font-semibold' : 'font-normal'} ${line}`}
            >
                {name}
            </th>
            {values.map((value, index) => (
                <td
                    key={index}
                    className={`py-3 text-end tabular-nums max-md:tracking-tight ${index === 0 ? 'font-semibold md:text-lg' : later} ${line}`}
                >
                    {money ? <Money amount={value} style="decimal" /> : value.toLocaleString('en-US')}
                </td>
            ))}
        </tr>
    );
}
