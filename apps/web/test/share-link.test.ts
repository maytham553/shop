import { afterEach, expect, it, vi } from 'vitest';
import { shareLink } from '../src/store/share-link.ts';

const url = 'https://shop.example/products/57?v=3';
const writeText = vi.fn<(text: string) => Promise<void>>();

function openBrowser(share?: () => Promise<void>) {
    writeText.mockReset().mockResolvedValue();
    vi.stubGlobal('navigator', { share, clipboard: { writeText } });
}

afterEach(() => {
    vi.unstubAllGlobals();
});

it('opens the share menu with the name and the address alone', async () => {
    const share = vi.fn<() => Promise<void>>().mockResolvedValue();
    openBrowser(share);
    expect(await shareLink('Watch', url)).toBe(false);
    expect(share).toHaveBeenCalledExactlyOnceWith({ title: 'Watch', url });
    expect(writeText).not.toHaveBeenCalled();
});

it.each([
    ['closes the share menu', 'AbortError'],
    ['presses again while the share menu is open', 'InvalidStateError'],
])('does nothing when the customer %s', async (_, error) => {
    openBrowser(() => Promise.reject(new DOMException('', error)));
    expect(await shareLink('Watch', url)).toBe(false);
    expect(writeText).not.toHaveBeenCalled();
});

it.each([
    ['there is no share menu', undefined],
    ['the browser refuses to open it', () => Promise.reject(new DOMException('', 'NotAllowedError'))],
])('copies the link when %s', async (_, share) => {
    openBrowser(share);
    expect(await shareLink('Watch', url)).toBe(true);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(url);
});

it('does not say that the link was copied when the browser refuses', async () => {
    openBrowser();
    writeText.mockRejectedValue(new DOMException('', 'NotAllowedError'));
    expect(await shareLink('Watch', url)).toBe(false);
});

it('does not say it on an address without HTTPS, where the browser has no clipboard', async () => {
    vi.stubGlobal('navigator', {});
    expect(await shareLink('Watch', url)).toBe(false);
});
