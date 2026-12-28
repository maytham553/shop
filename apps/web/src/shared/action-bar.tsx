import type { ReactNode } from 'react';

interface ActionBarProps {
    readonly children: ReactNode;
}

export function ActionBar({ children }: ActionBarProps) {
    return (
        <div className="sticky bottom-0 z-4 -mx-4 grid gap-3 bg-page px-4 pt-3 pb-[max(--spacing(3),env(safe-area-inset-bottom))] max-md:in-[.has-tabs]:bottom-[calc(--spacing(15)+env(safe-area-inset-bottom))] md:static md:mx-0 md:p-0">
            {children}
        </div>
    );
}
