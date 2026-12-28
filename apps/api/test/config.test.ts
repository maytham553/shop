import { expect, it } from 'vitest';
import { readConfig } from '../src/config.ts';

const required = {
    DATABASE_URL: 'postgres://localhost/shop',
    SITE_URL: 'https://shop.example',
    OWNER_EMAIL: 'Owner@Example.com',
    GOOGLE_CLIENT_ID: 'id',
    GOOGLE_CLIENT_SECRET: 'secret',
};

it('names the missing variable', () => {
    expect(() => readConfig({ PICTURES_FOLDER: 'pictures' })).toThrow(/DATABASE_URL/);
});

it('uses a default port', () => {
    expect(readConfig({ ...required, PICTURES_FOLDER: 'pictures' }).PORT).toBe(3000);
});

it('asks for the picture storage when there is no local folder', () => {
    expect(() => readConfig(required)).toThrow(/S3_BUCKET/);
});

it('reads the owner email in lowercase and the site address without a path', () => {
    const config = readConfig({ ...required, PICTURES_FOLDER: 'pictures', SITE_URL: 'https://shop.example/' });
    expect(config).toMatchObject({ OWNER_EMAIL: 'owner@example.com', SITE_URL: 'https://shop.example' });
});

it.each([
    ['http://localhost:5173', true],
    ['http://shop.example', false],
])('accepts the site address %s: %s', (SITE_URL, accepted) => {
    const read = () => readConfig({ ...required, PICTURES_FOLDER: 'pictures', SITE_URL });
    if (accepted) expect(read().SITE_URL).toBe(SITE_URL);
    else expect(read).toThrow(/https/);
});
