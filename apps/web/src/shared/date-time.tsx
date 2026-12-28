import { useShop, useTranslate } from './context.tsx';
import type { Translate } from './locale.ts';

export function dayAndTime(date: Date, timeZone: string) {
    const [day = '', time = ''] = new Intl.DateTimeFormat('sv', { dateStyle: 'short', timeStyle: 'short', timeZone })
        .format(date)
        .split(' ');
    return { day, time };
}

function dayBefore(day: string) {
    const date = new Date(day);
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
}

export function formatDateTime(at: string, timeZone: string, translate: Translate, now = new Date()) {
    const { day, time } = dayAndTime(new Date(at), timeZone);
    const today = dayAndTime(now, timeZone).day;
    if (day === today) return translate('time.today', { time });
    if (day === dayBefore(today)) return translate('time.yesterday', { time });
    return day;
}

interface DateTimeProps {
    readonly at: string;
}

export function DateTime({ at }: DateTimeProps) {
    const translate = useTranslate();
    const { timeZone } = useShop();
    return (
        <time dateTime={at} className="whitespace-nowrap tabular-nums">
            <bdi>{formatDateTime(at, timeZone, translate)}</bdi>
        </time>
    );
}
