import type { Listing } from './listing.ts';

export function listingQuery({ q, category, before }: Listing) {
    return {
        ...(q && { q }),
        ...(category && { category: String(category) }),
        ...(before && { before: String(before) }),
    };
}

export function listingAddress(listing: Listing) {
    const query = new URLSearchParams(listingQuery(listing)).toString();
    return query ? `/?${query}` : '/';
}

export function mayBeIndexed(listing: Listing) {
    return Object.keys(listingQuery(listing)).every((name) => name === 'category' || name === 'before');
}
