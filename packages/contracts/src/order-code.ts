const letters = 'abcdefghijkmnpqrstuvwxyz23456789';

export function newOrderCode() {
    const random = crypto.getRandomValues(new Uint8Array(12));
    return Array.from(random, (byte) => letters.charAt(byte % letters.length)).join('');
}
