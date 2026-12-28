import type { AccentColor } from '@shop/contracts';
import { createContext, use } from 'react';

interface DevSettings {
    accent: AccentColor;
    currency: string;
    setAccent: (accent: AccentColor) => void;
    setLanguage: (language: string) => void;
    setCurrency: (currency: string) => void;
}

export const DevSettingsContext = createContext<DevSettings | null>(null);

export function useDevSettings() {
    const settings = use(DevSettingsContext);
    if (!settings) throw new Error('DevSettingsContext is missing');
    return settings;
}
