import { invoicePapers, latinDigits, maxShopAbout } from '@shop/contracts';
import { useState } from 'react';
import { useRevalidator } from 'react-router';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { Choice } from '../../shared/choice.tsx';
import { ShopContext, useShop, useTranslate } from '../../shared/context.tsx';
import { Field, TextField, UnitInput } from '../field.tsx';
import { LanguageField } from '../language-field.tsx';
import { MoneyField } from '../money-field.tsx';
import { useReload } from '../reload.ts';
import { ErrorNotice, useSaving } from '../saving.tsx';
import type { LoadedSettings } from './load.ts';
import { AccentField, CurrencyField, LogoField, ShopNameField, WhatsappField } from './shop-fields.tsx';

type Form = Omit<LoadedSettings['settings'], 'about' | 'deliveryFee' | 'cancelDays'> & {
    about: string;
    deliveryFee: number | null;
    cancelDays: string;
};

export function ShopForm({ settings, currencies }: Readonly<LoadedSettings>) {
    const translate = useTranslate();
    const shop = useShop();
    const reload = useReload();
    const { revalidate } = useRevalidator();
    const saving = useSaving();
    const [form, setForm] = useState<Form>({
        ...settings,
        about: settings.about ?? '',
        whatsapp: `+${settings.whatsapp}`,
        deliveryFee: settings.deliveryFee,
        cancelDays: String(settings.cancelDays),
    });

    function change(part: Partial<Form>) {
        setForm((current) => ({ ...current, ...part }));
        saving.clear();
    }

    function changeCurrency(code: string) {
        if (code === form.currency) return;
        const listed = currencies.find((known) => known.code === code);
        const currencyDecimals = code === settings.currency ? settings.currencyDecimals : listed?.decimals;
        if (currencyDecimals !== undefined) change({ currency: code, currencyDecimals, deliveryFee: null });
    }

    async function save() {
        const { deliveryFee, cancelDays } = form;
        if (deliveryFee === null) throw new Error('The delivery fee is missing');
        await api.api.main.settings.$put({ json: { ...form, deliveryFee, cancelDays: Number(cancelDays) } });
        await Promise.all([reload(), revalidate()]);
    }

    return (
        <form
            className="grid gap-8"
            onSubmit={(event) => {
                event.preventDefault();
                void saving.run(save);
            }}
        >
            <h2>{translate('set.shop')}</h2>
            <ShopNameField
                value={form.name}
                onChange={(name) => {
                    change({ name });
                }}
            />
            <TextField
                label={translate('set.about')}
                hint={translate('set.about.hint', { n: maxShopAbout })}
                maxLength={maxShopAbout}
                value={form.about}
                onChange={(event) => {
                    change({ about: event.target.value });
                }}
            />
            <WhatsappField
                value={form.whatsapp}
                onChange={(whatsapp) => {
                    change({ whatsapp });
                }}
            />
            <ShopContext value={{ ...shop, currency: form.currency, currencyDecimals: form.currencyDecimals }}>
                <MoneyField
                    key={form.currency}
                    label={translate('order.fee')}
                    hint={translate('set.fee.hint')}
                    required
                    value={form.deliveryFee}
                    onChange={(deliveryFee) => {
                        change({ deliveryFee });
                    }}
                />
            </ShopContext>
            <Field label={translate('set.cancel')} hint={translate('set.cancel.hint')}>
                {(control) => (
                    <UnitInput
                        unit={translate('set.days')}
                        inputMode="numeric"
                        required
                        pattern="\d+"
                        maxLength={3}
                        value={form.cancelDays}
                        onChange={(event) => {
                            change({ cancelDays: latinDigits(event.target.value) });
                        }}
                        {...control}
                    />
                )}
            </Field>
            <Choice
                label={translate('set.paper')}
                options={invoicePapers.map((paper) => ({ value: paper, label: translate(`paper.${paper}`) }))}
                value={form.invoicePaper}
                onChange={(invoicePaper) => {
                    change({ invoicePaper });
                }}
            />
            <LanguageField
                label={translate('set.lang')}
                value={form.language}
                onChange={(language) => {
                    change({ language });
                }}
            />
            <LanguageField
                label={translate('set.stafflang')}
                value={form.adminLanguage}
                onChange={(adminLanguage) => {
                    change({ adminLanguage });
                }}
            />
            <AccentField
                value={form.accent}
                onChange={(accent) => {
                    change({ accent });
                }}
            />
            <LogoField
                value={form.logo}
                onChange={(logo) => {
                    change({ logo });
                }}
            />
            {settings.currencyLocked ? (
                <TextField
                    label={translate('set.currency')}
                    hint={translate('set.currency.locked')}
                    value={form.currency}
                    disabled
                />
            ) : (
                <CurrencyField currencies={currencies} value={form.currency} onChange={changeCurrency} />
            )}
            <ErrorNotice error={saving.error} />
            <Button type="submit" kind="primary" disabled={saving.busy}>
                {translate(saving.saved ? 'saved' : 'save')}
            </Button>
        </form>
    );
}
