import { afterEach, expect, it, vi } from 'vitest';
import { api, errorText } from '../src/shared/api.ts';
import { loadLocale } from '../src/shared/locale.ts';

afterEach(() => {
    vi.unstubAllGlobals();
});

async function textAfter(answer: () => Promise<Response>) {
    vi.stubGlobal('fetch', answer);
    const { translate } = await loadLocale('ar');
    const error: unknown = await api.api.public.shop.$get().catch((reason: unknown) => reason);
    return errorText(error, translate);
}

it('translates the error code of the API', async () => {
    const problem = { title: 'not_found', status: 404, code: 'not_found' };
    expect(await textAfter(() => Promise.resolve(Response.json(problem, { status: 404 })))).toBe('غير موجود.');
});

it.each([
    ['an answer that is not ours', () => Promise.resolve(new Response('<h1>502</h1>', { status: 502 }))],
    ['a code this page does not know', () => Promise.resolve(Response.json({ code: 'new' }, { status: 400 }))],
    ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch'))],
])('has a text for %s', async (_, answer) => {
    const { translate } = await loadLocale('ar');
    expect(await textAfter(answer)).toBe(translate('error.unexpected'));
});
