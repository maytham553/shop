import { expect, it } from 'vitest';
import { readConfig } from '../src/config.ts';

it('names the missing variable', () => {
    expect(() => readConfig({})).toThrow(/DATABASE_URL/);
});

it('uses a default port', () => {
    expect(readConfig({ DATABASE_URL: 'postgres://localhost/shop' }).PORT).toBe(3000);
});
