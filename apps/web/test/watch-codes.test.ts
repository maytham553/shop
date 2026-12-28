import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { watchCodes } from '../src/admin/scan/watch-codes.ts';

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

interface Scene {
    readonly inView: (seconds: number) => string | null;
    readonly findSeconds?: number;
    readonly closeAt?: number;
    readonly answer?: 'continue' | 'finish';
}

async function watch({ inView, findSeconds = 0, closeAt = 10, answer = 'continue' }: Scene) {
    const found: string[] = [];
    const seconds = () => performance.now() / 1000 - start;
    const start = performance.now() / 1000;
    const watching = watchCodes({
        read: () => Promise.resolve(inView(seconds())),
        find: async (text) => {
            await new Promise((resolve) => setTimeout(resolve, findSeconds * 1000));
            return text;
        },
        onFound: (text) => {
            found.push(text);
            return answer;
        },
        isClosed: () => seconds() >= closeAt,
    });
    await vi.advanceTimersByTimeAsync(20_000);
    await watching;
    return found;
}

it('counts a code once while it stays in view, also when finding it is slow', async () => {
    expect(await watch({ inView: () => 'a' })).toEqual(['a']);
    expect(await watch({ inView: () => 'a', findSeconds: 3 })).toEqual(['a']);
});

it('counts a code once when some pictures are not clear', async () => {
    const blinking = (seconds: number) => (seconds % 1 < 0.2 ? 'a' : null);
    expect(await watch({ inView: blinking })).toEqual(['a']);
});

it('counts a code again after it was taken away', async () => {
    const twice = (seconds: number) => (seconds < 1 || seconds > 4 ? 'a' : null);
    expect(await watch({ inView: twice })).toEqual(['a', 'a']);
});

it('counts two codes once each when both stay in view', async () => {
    const both = (seconds: number) => (seconds % 0.5 < 0.25 ? 'a' : 'b');
    expect(await watch({ inView: both })).toEqual(['a', 'b']);
    expect(await watch({ inView: both, findSeconds: 1.7 })).toEqual(['a', 'b']);
});

it('stops at the first code when that finishes the work', async () => {
    const changing = (seconds: number) => String(Math.floor(seconds));
    expect(await watch({ inView: changing, answer: 'finish' })).toEqual(['0']);
});

it('ignores a code that is found after closing', async () => {
    expect(await watch({ inView: () => 'a', findSeconds: 3, closeAt: 1 })).toEqual([]);
});
