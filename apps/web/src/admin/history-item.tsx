import type { ReactNode } from 'react';
import { DateTime } from '../shared/date-time.tsx';

interface HistoryItemProps {
    readonly by: string | undefined;
    readonly at: string;
    readonly end?: ReactNode;
    readonly children: ReactNode;
}

export function HistoryItem({ by, at, end, children }: HistoryItemProps) {
    return (
        <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-2.5 wrap-anywhere">
            <div>{children}</div>
            {end}
            <div className="col-span-full text-sm text-muted">
                <bdi>{by}</bdi> · <DateTime at={at} />
            </div>
        </li>
    );
}
