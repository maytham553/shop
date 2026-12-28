import { useTranslate } from '../shared/context.tsx';
import { languages, searchLanguages, type Language } from './languages.ts';
import { PickerField } from './picker-field.tsx';

const fontLanguages = ['ar', 'en'];

function LanguageName({ code, name }: Readonly<Language>) {
    return (
        <bdi lang={code} className={fontLanguages.includes(code) ? '' : 'font-[system-ui]'}>
            {name}
        </bdi>
    );
}

interface LanguageFieldProps {
    readonly label: string;
    readonly value: string;
    readonly onChange: (code: string) => void;
}

export function LanguageField(props: LanguageFieldProps) {
    const translate = useTranslate();
    return (
        <PickerField
            items={languages}
            show={(language) => <LanguageName {...language} />}
            search={searchLanguages}
            searchLabel={translate('lang.search')}
            {...props}
        />
    );
}
