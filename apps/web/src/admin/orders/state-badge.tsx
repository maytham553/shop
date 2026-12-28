import type { OrderState } from '@shop/contracts';
import { Badge } from '../../shared/badge.tsx';
import { useTranslate } from '../../shared/context.tsx';
import type { Tone } from '../../shared/tone.ts';

const stateTones: Partial<Record<OrderState, Tone>> = { new: 'accent', out: 'warn', delivered: 'warn', paid: 'ok' };

interface StateBadgeProps {
    readonly state: OrderState;
}

export function StateBadge({ state }: StateBadgeProps) {
    const translate = useTranslate();
    return <Badge tone={stateTones[state]}>{translate(`status.${state}`)}</Badge>;
}
