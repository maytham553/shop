import { useTranslate } from '../../shared/context.tsx';
import { PickerField } from '../picker-field.tsx';
import { searchPlaces, type Category } from './tree.ts';

const none = '0';
const joined = (names: string[]) => names.join(' › ');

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
                    {above.length > 0 && <bdi className="text-sm font-normal text-muted">{joined(above)}</bdi>}
                </span>
            )}
            showChosen={({ name, above }) => <bdi className="wrap-anywhere">{joined([...above, name])}</bdi>}
            search={searchPlaces}
            searchLabel={translate('cat.search')}
            value={String(value ?? none)}
            onChange={(code) => {
                onChange(code === none ? null : Number(code));
            }}
        />
    );
}
