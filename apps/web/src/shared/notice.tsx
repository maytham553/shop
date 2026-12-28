import type { ReactNode } from 'react';
import { Icon, type IconName } from './icon.tsx';
import { tones, type Tone } from './tone.ts';

interface NoticeProps {
    readonly tone?: Tone;
    readonly icon?: IconName;
    readonly children: ReactNode;
}

export function Notice({ tone, icon = 'alert', children }: NoticeProps) {
    return (
        <div
            role={tone === 'danger' ? 'alert' : undefined}
            className={`flex items-start gap-3 rounded-md px-4 py-3 ${tone ? tones[tone] : 'bg-fill in-[.admin]:bg-paper'}`}
        >
            <Icon name={icon} className="mt-px size-5.5" />
            <div className="grid min-w-0 flex-1 justify-items-start gap-2">{children}</div>
        </div>
    );
}
