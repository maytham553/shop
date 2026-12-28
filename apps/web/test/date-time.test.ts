import { expect, it } from 'vitest';
import { formatDateTime } from '../src/shared/date-time.tsx';
import { createTranslate } from '../src/shared/locale.ts';

const translate = createTranslate({}, { 'time.today': 'Today {time}', 'time.yesterday': 'Yesterday {time}' });

it.each([
    ['2026-12-28T11:20:00Z', 'Today \u206814:20\u2069'],
    ['2026-12-27T21:00:00Z', 'Today \u206800:00\u2069'],
    ['2026-12-27T20:59:00Z', 'Yesterday \u206823:59\u2069'],
    ['2026-12-26T20:59:00Z', '2026-12-26'],
])('shows %s in the time zone of the shop', (at, text) => {
    expect(formatDateTime(at, 'Asia/Baghdad', translate, new Date('2026-12-28T12:00:00Z'))).toBe(text);
});

it('finds yesterday after a day of 25 hours', () => {
    const now = new Date('2026-10-25T22:30:00Z');
    expect(formatDateTime('2026-10-24T10:00:00Z', 'Europe/Berlin', translate, now)).toBe('Yesterday \u206812:00\u2069');
});
