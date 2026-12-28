import { isPlainPress } from './plain-press.ts';
import { visitType } from './visit.ts';

const hour = 60 * 60 * 1000;
const longestWait = 20_000;

interface SavedList {
    products: string;
    next: string | null;
    top: number;
    leftAt: number;
}

function start(list: HTMLElement, more: HTMLElement, link: HTMLAnchorElement) {
    let top = 0;
    let request: AbortController | null = null;
    const observer = new IntersectionObserver(
        (reports) => {
            if (reports.some(({ isIntersecting }) => isIntersecting)) void addNext();
        },
        { rootMargin: '0px 0px 200%' },
    );

    function save() {
        const next = more.isConnected ? link.href : null;
        const saved: SavedList = { products: list.innerHTML, next, top: scrollY, leftAt: Date.now() };
        try {
            history.replaceState(saved, '');
        } catch {
            // The browser refuses a list that is too large. Only the way back to this place is lost.
        }
    }

    function restore() {
        const saved = history.state as SavedList | null;
        if (!saved || visitType() !== 'back_forward' || Date.now() - saved.leftAt > hour) return;
        list.innerHTML = saved.products;
        continueFrom(saved.next);
        scrollTo(0, saved.top);
    }

    function continueFrom(next: string | null | undefined) {
        if (next) link.href = next;
        else more.remove();
    }

    function add(page: Document) {
        const shown = new Set(Array.from(list.querySelectorAll('a'), ({ pathname }) => pathname));
        const added = [...page.querySelectorAll('#products > li')].filter(
            (product) => !shown.has(product.querySelector('a')?.pathname ?? ''),
        );
        for (const picture of added.flatMap((product) => [...product.querySelectorAll('img')]))
            picture.loading = 'lazy';
        const hadFocus = document.activeElement === link;
        list.append(...added);
        continueFrom(page.querySelector<HTMLAnchorElement>('#more a')?.href);
        if (hadFocus) (added[0] ?? list.lastElementChild)?.querySelector('a')?.focus({ preventScroll: true });
    }

    async function addNext() {
        if (request) return;
        const thisRequest = new AbortController();
        request = thisRequest;
        const timer = setTimeout(() => {
            thisRequest.abort();
        }, longestWait);
        more.removeAttribute('data-failed');
        try {
            const response = await fetch(link.href, { signal: thisRequest.signal });
            if (!response.ok && response.status !== 404)
                throw new Error(`The store answered ${String(response.status)}`);
            add(new DOMParser().parseFromString(await response.text(), 'text/html'));
            save();
            lookAgain();
        } catch {
            if (request !== thisRequest) return;
            observer.unobserve(link);
            more.setAttribute('data-failed', '');
        } finally {
            clearTimeout(timer);
            if (request === thisRequest) request = null;
        }
    }

    // An observer reports only a change, and the link may still be near after products were added.
    function lookAgain() {
        observer.unobserve(link);
        observer.observe(link);
    }

    link.addEventListener('click', (event) => {
        if (!isPlainPress(event)) return;
        event.preventDefault();
        void addNext();
    });
    addEventListener('pagehide', () => {
        top = scrollY;
        save();
        request?.abort();
        request = null;
    });
    addEventListener('pageshow', ({ persisted }) => {
        if (persisted) scrollTo(0, top);
        lookAgain();
    });

    history.scrollRestoration = 'manual';
    restore();
}

const list = document.getElementById('products');
const more = document.getElementById('more');
const link = more?.querySelector('a');
if (list && more && link) start(list, more, link);
