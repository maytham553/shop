import type { ReactNode } from 'react';
import { Button } from './button.tsx';
import { useTranslate } from './context.tsx';
import { Icon, type IconName } from './icon.tsx';

interface PageMessageProps {
    readonly icon: IconName;
    readonly title: string;
    readonly body?: ReactNode;
    readonly children?: ReactNode;
}

export function PageMessage({ icon, title, body, children }: PageMessageProps) {
    return (
        <div className="mx-auto grid max-w-96 flex-1 content-center justify-items-center gap-3 py-12 text-center">
            <Icon name={icon} className="size-10 stroke-[1.5] text-muted" />
            <h2>{title}</h2>
            {body && <p className="text-muted">{body}</p>}
            {children && <div className="mt-2">{children}</div>}
        </div>
    );
}

interface LoadErrorProps {
    readonly onRetry: () => void;
}

export function LoadError({ onRetry }: LoadErrorProps) {
    const translate = useTranslate();
    return (
        <PageMessage icon="offline" title={translate('error.title')} body={translate('error.body')}>
            <Button kind="primary" onClick={onRetry}>
                {translate('retry')}
            </Button>
        </PageMessage>
    );
}
