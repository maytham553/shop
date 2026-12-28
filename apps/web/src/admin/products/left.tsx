import { lowStock } from '@shop/contracts';
import { Badge } from '../../shared/badge.tsx';
import { useTranslate } from '../../shared/context.tsx';

interface LeftProps {
    readonly left: number;
}

export function Left({ left }: LeftProps) {
    const translate = useTranslate();
    if (left === 0) return <Badge tone="danger">{translate('store.out')}</Badge>;
    const text = translate('left', { n: left });
    return left <= lowStock ? <Badge tone="warn">{text}</Badge> : <span className="text-sm text-muted">{text}</span>;
}
