import { accentColors, maxShopName, whatsappSchema, type AccentColor, type Currency } from '@shop/contracts';
import { api } from '../../shared/api.ts';
import { Choice } from '../../shared/choice.tsx';
import { useLocale, useTranslate } from '../../shared/context.tsx';
import { TextField } from '../field.tsx';
import { PickerField } from '../picker-field.tsx';
import { PictureField } from '../picture-field.tsx';
import { searchCurrencies } from './currencies.ts';

interface TextProps {
    readonly value: string;
    readonly onChange: (value: string) => void;
}

export function ShopNameField({ value, onChange }: TextProps) {
    const translate = useTranslate();
    return (
        <TextField
            label={translate('set.name')}
            required
            pattern=".*\S.*"
            maxLength={maxShopName}
            value={value}
            onChange={(event) => {
                onChange(event.target.value);
            }}
        />
    );
}

export function WhatsappField({ value, onChange }: TextProps) {
    const translate = useTranslate();
    const problem = whatsappSchema.safeParse(value).success ? '' : translate('set.phone.wrong');
    return (
        <TextField
            ref={(input) => input?.setCustomValidity(problem)}
            label={translate('set.phone')}
            hint={translate('set.phone.hint')}
            type="tel"
            dir="ltr"
            value={value}
            onChange={(event) => {
                onChange(event.target.value);
            }}
        />
    );
}

interface CurrencyFieldProps extends TextProps {
    readonly currencies: Currency[];
}

export function CurrencyField({ currencies, value, onChange }: CurrencyFieldProps) {
    const { language, translate } = useLocale();
    const names = new Intl.DisplayNames([language], { type: 'currency' });
    return (
        <PickerField
            label={translate('set.currency')}
            hint={translate('set.currency.hint')}
            placeholder={translate('set.currency.choose')}
            items={currencies}
            show={({ code }) => (
                <>
                    <bdi>{code}</bdi> <bdi className="text-muted">{names.of(code)}</bdi>
                </>
            )}
            search={(all, typed) => searchCurrencies(all, typed, language)}
            searchLabel={translate('set.currency.search')}
            value={value}
            onChange={onChange}
        />
    );
}

const accents = Object.keys(accentColors) as AccentColor[];

interface AccentFieldProps {
    readonly value: AccentColor;
    readonly onChange: (value: AccentColor) => void;
}

export function AccentField({ value, onChange }: AccentFieldProps) {
    const translate = useTranslate();
    return (
        <Choice
            label={translate('set.accent')}
            options={accents.map((name) => ({
                value: name,
                name: translate(`accent.${name}`),
                label: <span className="size-6 rounded-full" style={{ background: accentColors[name] }} />,
            }))}
            value={value}
            onChange={onChange}
        />
    );
}

async function uploadLogo(file: File) {
    const response = await api.api.main.settings.logo.$post(undefined, { init: { body: file } });
    return (await response.json()).logo;
}

interface LogoFieldProps {
    readonly value: string | null;
    readonly onChange: (value: string | null) => void;
}

export function LogoField({ value, onChange }: LogoFieldProps) {
    const translate = useTranslate();
    return (
        <PictureField
            label={translate('set.logo')}
            hint={translate('set.logo.hint')}
            value={value}
            upload={uploadLogo}
            onChange={onChange}
        />
    );
}
