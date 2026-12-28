import type { ReactNode } from 'react';
import { useTranslate } from '../../shared/context.tsx';

interface ReportTableProps {
    readonly title: string;
    readonly children: ReactNode;
}

export function ReportTable({ title, children }: ReportTableProps) {
    const translate = useTranslate();
    return (
        <div className="rounded-lg bg-paper px-4 py-2 max-[22rem]:px-2 md:px-6">
            <table className="w-full table-fixed">
                <thead className="text-sm text-muted">
                    <tr>
                        <th scope="col" className="w-[19%] py-2.5 text-start font-normal">
                            {title}
                        </th>
                        <th scope="col" className="py-2.5 text-end font-normal">
                            {translate('rep.today')}
                        </th>
                        <th scope="col" className="py-2.5 text-end font-normal">
                            {translate('rep.month')}
                        </th>
                        <th scope="col" className="py-2.5 text-end font-normal">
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
