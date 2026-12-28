import { barcodeSchema, readLabelLink, writeLabelLink } from '@shop/contracts';
import { expect, it } from 'vitest';

const label = { productId: 12, variantId: 57 };

it('reads the link that it writes, also as an Arabic keyboard types it', () => {
    const link = writeLabelLink('https://shop.example', label);
    expect(link).toBe('https://shop.example/products/12?v=57');
    for (const typed of [link, 'اففحس://صصص/12؟ر=57', '12؟د=٥٧', ` ${link}\n`]) {
        expect(readLabelLink(typed)).toEqual(label);
    }
});

it.each(['6290000000016', 'https://shop.example/products/12', 'https://shop.example/products/12?v=57&a=1', ''])(
    'does not take %s for a label',
    (text) => {
        expect(readLabelLink(text)).toBeNull();
    },
);

it('accepts the code of a box and refuses a label or a very long code', () => {
    expect(barcodeSchema.parse('0036000291452')).toBe('036000291452');
    expect(barcodeSchema.parse('036000291452')).toBe('036000291452');
    expect(barcodeSchema.parse('0036-A')).toBe('0036-A');
    expect(barcodeSchema.safeParse(writeLabelLink('https://shop.example', label)).success).toBe(false);
    expect(barcodeSchema.safeParse('9'.repeat(65)).success).toBe(false);
});
