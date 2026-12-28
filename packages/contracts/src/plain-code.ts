import { latinDigits } from './digits.ts';

// The same UPC-A code is read with 12 digits by some readers, and with a zero before them by others.
const upcWithZero = /^0(?=\d{12}$)/;

export function plainCode(typed: string) {
    return latinDigits(typed)
        .replace(/[\s\p{C}]/gu, '')
        .replace(upcWithZero, '');
}
