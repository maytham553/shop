import type { ReactNode } from 'react';

interface CardProps {
    readonly children: ReactNode;
}

export function Card({ children }: CardProps) {
    return <div className="grid gap-4 rounded-lg bg-paper px-4 py-5 md:p-6">{children}</div>;
}
