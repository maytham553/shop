import { Fragment } from 'react';
import { useTranslate } from '../../shared/context.tsx';
import { PickerField } from '../picker-field.tsx';
import { searchPlaces, type Category } from './tree.ts';

const none = '0';
const arrow = ' › ';

interface PathProps {
    readonly names: string[];
}

function Path({ names }: PathProps) {
    return names.map((name, index) => (
        <Fragment key={index}>
            {index > 0 && arrow}
            <bdi>{name}</bdi>
        </Fragment>
    ));
}

interface CategoryFieldProps {
    readonly label: string;
    readonly noneText: string;
    readonly categories: Category[];
    readonly value: number | null;
    readonly onChange: (id: number | null) => void;
}

export function CategoryField({ label, noneText, categories, value, onChange }: CategoryFieldProps) {
    const translate = useTranslate();
    const places = categories.map(({ id, name, above }) => ({ code: String(id), name, above }));
    return (
        <PickerField
            label={label}
            items={[{ code: none, name: noneText, above: [] }, ...places]}
            show={({ name, above }) => (
                <span className="grid py-1.5 wrap-anywhere">
                    <bdi>{name}</bdi>
                    {above.length > 0 && (
                        <span className="text-sm font-normal text-muted">
                            <Path names={above} />
                        </span>
                    )}
                </span>
            )}
            showChosen={({ name, above }) => (
                <span className="wrap-anywhere">
                    <Path names={[...above, name]} />
                </span>
            )}
            search={searchPlaces}
            searchLabel={translate('cat.search')}
            value={String(value ?? none)}
            onChange={(code) => {
                onChange(code === none ? null : Number(code));
            }}
        />
    );
}
