import { expect, it } from 'vitest';
import { connect } from '../src/db/index.ts';
import { memoryStorage } from './storage.ts';
import { createTestApp } from './test-app.ts';

const db = connect('postgres://localhost/unused');

async function readPolicy(picturesUrl: string) {
    const app = createTestApp({ db, storage: { ...memoryStorage(), url: picturesUrl } });
    return (await app.request('/missing')).headers.get('content-security-policy');
}

it('protects an error like every other answer', async () => {
    const { status, headers } = await createTestApp({ db }).request('/missing');
    expect(status).toBe(404);
    expect(headers.get('strict-transport-security')).toBe('max-age=15552000');
    expect(headers.get('permissions-policy')).toBe('camera=(self), microphone=(), geolocation=()');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('referrer-policy')).toBe('same-origin');
});

it.each([
    ['https://pictures.example/shop', "img-src 'self' https://pictures.example;"],
    ['/api/public/pictures', "img-src 'self';"],
])('allows the pictures of %s only', async (picturesUrl, allowed) => {
    expect(await readPolicy(picturesUrl)).toContain(allowed);
});
