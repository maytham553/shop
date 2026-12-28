import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

export function start(screen: ReactNode) {
    const root = document.getElementById('root');
    if (!root) throw new Error('#root is missing');
    createRoot(root).render(<StrictMode>{screen}</StrictMode>);
}
