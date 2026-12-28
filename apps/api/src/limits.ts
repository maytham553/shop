import arabic from '@shop/locales/ar.json' with { type: 'json' };
import english from '@shop/locales/en.json' with { type: 'json' };
import { defineMiddleware } from 'hono/handler';
import { expandIPv6 } from 'hono/utils/ipaddr';
import { problemResponse } from './errors.ts';

export const requestLimits = { signIn: 30, other: 1200 };

const texts = [arabic, english].map(({ dir, text }) => `<p dir="${dir}">${text['error.too_many_requests']}</p>`);
const page = `<!doctype html>
<html style="padding: 20vh 1rem; font: 1.25rem system-ui; text-align: center">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>429</title>
${texts.join('\n')}
</html>
`;

// One home or phone has every IPv6 address with the same first half.
function visitorOf(address: string) {
    return address.includes(':') ? expandIPv6(address).slice(0, 19) : address;
}

export function limitRequests(addressHeader: string | undefined) {
    const counts = new Map<string, number>();
    let countedMinute = 0;

    function isOverLimit(address: string, kind: keyof typeof requestLimits) {
        const minute = Math.floor(Date.now() / 60_000);
        if (minute !== countedMinute) {
            counts.clear();
            countedMinute = minute;
        }
        const key = `${kind} ${visitorOf(address)}`;
        const count = (counts.get(key) ?? 0) + 1;
        counts.set(key, count);
        return count > requestLimits[kind];
    }

    return defineMiddleware(async (c, next) => {
        const { path } = c.req;
        const address = addressHeader && c.req.header(addressHeader);
        const isFile = /^\/(assets|fonts)\/.*\./.test(path) && !c.req.url.includes('?');
        const kind = path.startsWith('/api/public/auth/') ? 'signIn' : 'other';
        if (!address || isFile || !isOverLimit(address, kind)) return next();

        const isPage = c.req.header('accept')?.includes('text/html');
        const response = isPage ? c.html(page, 429) : problemResponse('too_many_requests');
        response.headers.set('cache-control', 'no-store');
        response.headers.set('retry-after', '60');
        return response;
    });
}
