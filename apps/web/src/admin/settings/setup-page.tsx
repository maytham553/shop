import type { Currency } from '@shop/contracts';
import { useState, type ReactNode } from 'react';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useLocale, useTranslate } from '../../shared/context.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { LanguageField } from '../language-field.tsx';
import { useReload } from '../reload.ts';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { CurrencyField, LogoField, ShopNameField, WhatsappField } from './shop-fields.tsx';

interface SetupMainProps {
    readonly children: ReactNode;
}

function SetupMain({ children }: SetupMainProps) {
    const translate = useTranslate();
    return (
        <main className="mx-auto flex min-h-dvh max-w-152 flex-col px-4 pt-4 md:px-8 md:py-8">
            <title>{translate('setup.title')}</title>
            {children}
        </main>
    );
}

export function WaitForOwner() {
    const translate = useTranslate();
    return (
        <SetupMain>
            <PageMessage icon="shop" title={translate('setup.wait')} body={translate('setup.wait.body')} />
        </SetupMain>
    );
}

interface SetupPageProps {
    readonly currencies: Currency[];
}

export function SetupPage({ currencies }: SetupPageProps) {
    const { language, translate } = useLocale();
    const reload = useReload();
    const saving = useSaving();
    const [setup, setSetup] = useState({
        language,
        adminLanguage: language,
        name: '',
        currency: '',
        whatsapp: '',
        logo: null as string | null,
    });

    function change(part: Partial<typeof setup>) {
        setSetup((current) => ({ ...current, ...part }));
    }

    async function save() {
        const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
        await api.api.main.settings.setup.$post({ json: { ...setup, timeZone } });
        await reload();
    }

    return (
        <SetupMain>
            <form
                className="grid gap-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void saving.run(save);
                }}
            >
                <div className="grid gap-1">
                    <h1>{translate('setup.title')}</h1>
                    <p className="text-muted">{translate('setup.body')}</p>
                </div>
                <LanguageField
                    label={translate('set.lang')}
                    value={setup.language}
                    onChange={(code) => {
                        change({ language: code });
                    }}
                />
                <LanguageField
                    label={translate('set.stafflang')}
                    value={setup.adminLanguage}
                    onChange={(adminLanguage) => {
                        change({ adminLanguage });
                    }}
                />
                <ShopNameField
                    value={setup.name}
                    onChange={(name) => {
                        change({ name });
                    }}
                />
                <CurrencyField
                    currencies={currencies}
                    value={setup.currency}
                    onChange={(currency) => {
                        change({ currency });
                    }}
                />
                <WhatsappField
                    value={setup.whatsapp}
                    onChange={(whatsapp) => {
                        change({ whatsapp });
                    }}
                />
                <LogoField
                    value={setup.logo}
                    onChange={(logo) => {
                        change({ logo });
                    }}
                />
                <ErrorNotice error={saving.error} />
                <ActionBar>
                    <Button type="submit" kind="primary" disabled={saving.busy}>
                        {translate('setup.done')}
                    </Button>
                </ActionBar>
            </form>
        </SetupMain>
    );
}
