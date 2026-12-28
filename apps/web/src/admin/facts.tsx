import type { ReactNode } from 'react';

interface FactsProps {
    readonly children: ReactNode;
}

export function Facts({ children }: FactsProps) {
    return <dl className="grid gap-2.5">{children}</dl>;
}

interface FactProps {
    readonly name: ReactNode;
    readonly strong?: boolean;
    readonly children: ReactNode;
}

export function Fact({ name, strong = false, children }: FactProps) {
    return (
        <div className={`flex justify-between gap-4 ${strong ? 'text-lg font-semibold' : ''}`}>
            <dt className={strong ? '' : 'text-muted'}>{name}</dt>
            <dd className="min-w-0 text-end wrap-anywhere">{children}</dd>
        </div>
    );
}
