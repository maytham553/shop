import type { InvoicePaper } from '@shop/contracts';
import { useCallback, useState, type ReactNode } from 'react';

const receiptMargin = 4;
const millimetresPerPixel = 25.4 / 96;

const papers = {
    a4: {
        sheet: 'px-4 py-5 md:p-10',
        article: 'text-ink',
    },
    receipt: {
        sheet: 'w-fit justify-self-center p-[4mm]',
        // On a scaled display, a line prints thicker than it was measured. A line in every row adds up to a second page.
        article:
            '[&_tbody_tr:not(:last-child)]:border-0 w-[72mm] pb-1 text-sm text-ink [--color-ink:black] [--color-line:black] [--color-muted:black]',
    },
};

interface PaperProps {
    readonly size: InvoicePaper;
    readonly language: string;
    readonly dir: string;
    readonly children: ReactNode;
}

export function Paper({ size, language, dir, children }: PaperProps) {
    const [height, setHeight] = useState(0);
    const watchHeight = useCallback((article: HTMLElement) => {
        const observer = new ResizeObserver(() => {
            setHeight(article.getBoundingClientRect().height);
        });
        observer.observe(article);
        return () => {
            observer.disconnect();
        };
    }, []);
    // CSS has no automatic page height, so the page of a receipt gets the height of what is on it.
    // It gets one millimetre more, because a scaled display measures a little less than what is printed.
    const receiptHeight = Math.ceil(height * millimetresPerPixel) + 1 + receiptMargin * 2;
    const page =
        size === 'a4'
            ? 'size: A4; margin: 15mm'
            : `size: 80mm ${String(receiptHeight)}mm; margin: ${String(receiptMargin)}mm`;
    const { sheet, article } = papers[size];
    return (
        <div className={`rounded-lg bg-paper print:rounded-none print:p-0 ${sheet}`}>
            <style>{`@page { ${page} }`}</style>
            <article ref={watchHeight} lang={language} dir={dir} className={`flow-root ${article}`}>
                {children}
            </article>
        </div>
    );
}
