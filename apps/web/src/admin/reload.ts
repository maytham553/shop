import { createContext, use } from 'react';

export const ReloadContext = createContext<(() => Promise<void>) | null>(null);

export function useReload() {
    const reload = use(ReloadContext);
    if (!reload) throw new Error('ReloadContext is missing');
    return reload;
}
