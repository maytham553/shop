import { expect, it } from 'vitest';
import { createTranslate } from '../src/shared/locale.ts';

const translate = createTranslate({ left: 'المتبقي {n}' }, { left: '{n} left', 'log.price': 'From {m_a} to {m_b}' });

it('puts the values inside the text', () => {
    expect(translate('left', { n: 0 })).toBe('المتبقي 0');
});

it('uses the English text when a translation is missing, and keeps each text value in its own direction', () => {
    expect(translate('log.price', { m_a: '1,000', m_b: '$&' })).toBe('From \u20681,000\u2069 to \u2068$&\u2069');
});
