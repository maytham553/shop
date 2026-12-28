import type { ReactNode } from 'react';
import { tones, type Tone } from './tone.ts';

interface BadgeProps {
    readonly tone?: Tone | undefined;
    readonly children: ReactNode;
}

export function Badge({ tone, children }: BadgeProps) {
    return (
        <span
            className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-sm font-medium whitespace-nowrap ${tone ? tones[tone] : 'bg-fill text-muted'}`}
        >
            {children}
        </span>
    );
}
