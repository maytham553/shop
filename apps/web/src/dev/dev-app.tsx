import { accentColors, type AccentColor } from '@shop/contracts';
import { useLayoutEffect, useState } from 'react';
import { Admin } from '../admin/admin.tsx';
import { LocaleProvider, PicturesUrlContext, ShopContext } from '../shared/context.tsx';
import { loadLocale, type Locale } from '../shared/locale.ts';
import { sections } from './sections.tsx';
import { DevSettingsContext } from './settings.ts';

const currencyDecimals: Record<string, number> = { IQD: 0, USD: 2, KWD: 3 };

interface DevAppProps {
    readonly firstLocale: Locale;
}

export function DevApp({ firstLocale }: DevAppProps) {
    const [locale, setLocale] = useState(firstLocale);
    const [accent, setAccent] = useState<AccentColor>('blue');
    const [currency, setCurrency] = useState('IQD');

    useLayoutEffect(() => {
        document.documentElement.style.setProperty('--color-accent', accentColors[accent]);
    }, [accent]);

    const setLanguage = (language: string) => void loadLocale(language).then(setLocale);
    const shop = {
        name: 'محل تجريبي',
        currency,
        currencyDecimals: currencyDecimals[currency] ?? 0,
        timeZone: 'Asia/Baghdad',
    };
    return (
        <DevSettingsContext value={{ accent, currency, setAccent, setLanguage, setCurrency }}>
            <LocaleProvider locale={locale}>
                <ShopContext value={shop}>
                    <PicturesUrlContext value="/dev">
                        <Admin sections={sections} basename="/dev" />
                    </PicturesUrlContext>
                </ShopContext>
            </LocaleProvider>
        </DevSettingsContext>
    );
}
