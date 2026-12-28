import { expect, it } from 'vitest';
import { readConfig } from '../src/config.ts';

const DATABASE_URL = 'postgres://localhost/shop';

it('names the missing variable', () => {
    expect(() => readConfig({ PICTURES_FOLDER: 'pictures' })).toThrow(/DATABASE_URL/);
});

it('uses a default port', () => {
    expect(readConfig({ DATABASE_URL, PICTURES_FOLDER: 'pictures' }).PORT).toBe(3000);
});

it('asks for the picture storage when there is no local folder', () => {
    expect(() => readConfig({ DATABASE_URL })).toThrow(/S3_BUCKET/);
});
