import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { LocaleProvider } from './context.tsx';
import type { Locale } from './locale.ts';
import './styles.css';

export function start(locale: Locale, screen: ReactNode) {
    const root = document.getElementById('root');
    if (!root) throw new Error('#root is missing');
    createRoot(root).render(
        <StrictMode>
            <LocaleProvider locale={locale}>{screen}</LocaleProvider>
        </StrictMode>,
    );
}
