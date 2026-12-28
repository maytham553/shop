import { accentColors, type AccentColor } from '@shop/contracts';
import { LanguageField } from '../admin/language-field.tsx';
import { Page } from '../admin/page.tsx';
import { Button } from '../shared/button.tsx';
import { Choice } from '../shared/choice.tsx';
import { useLocale } from '../shared/context.tsx';
import { useDevSettings } from './settings.ts';

const accents = Object.keys(accentColors) as AccentColor[];

export function SettingsPage() {
    const { language, translate } = useLocale();
    const { accent, currency, setAccent, setLanguage, setCurrency } = useDevSettings();
    return (
        <Page title={translate('nav.settings')} narrow>
            <LanguageField label={translate('set.mylang')} value={language} onChange={setLanguage} />
            <Choice
                label={translate('set.accent')}
                options={accents.map((name) => ({
                    value: name,
                    name: translate(`accent.${name}`),
                    label: <span className="size-6 rounded-full" style={{ background: accentColors[name] }} />,
                }))}
                value={accent}
                onChange={setAccent}
            />
            <Choice
                label={translate('set.currency')}
                options={['IQD', 'USD', 'KWD'].map((code) => ({ value: code, label: code }))}
                value={currency}
                onChange={setCurrency}
            />
            <Button kind="primary">{translate('save')}</Button>
        </Page>
    );
}
