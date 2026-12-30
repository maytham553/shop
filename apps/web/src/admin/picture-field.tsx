import { useId } from 'react';
import { errorText } from '../shared/api.ts';
import { Button } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import { Picture } from '../shared/picture.tsx';
import { PictureInput } from './picture-input.tsx';
import { useSaving } from './saving.tsx';

export const pictureDropStyle =
    'relative grid min-h-24 place-content-center justify-items-center gap-1 rounded-md border border-dashed border-muted bg-paper p-3 font-medium text-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent';

interface PictureFieldProps {
    readonly label: string;
    readonly hint: string;
    readonly use?: 'logo' | 'tile';
    readonly value: string | null;
    readonly upload: (file: File) => Promise<string>;
    readonly onChange: (value: string | null) => void;
}

export function PictureField({ label, hint, use = 'logo', value, upload, onChange }: PictureFieldProps) {
    const translate = useTranslate();
    const id = useId();
    const uploading = useSaving();
    const action = translate(value ? 'item.picture.change' : 'pick.image');
    const error = uploading.error === null ? null : errorText(uploading.error, translate);
    return (
        <div className="grid gap-1.5">
            <label htmlFor={id} className="font-medium">
                {label}
            </label>
            <div className={pictureDropStyle}>
                <PictureInput
                    id={id}
                    aria-describedby={`${id}-note`}
                    uploading={uploading}
                    upload={upload}
                    onChange={onChange}
                />
                {value ? <Picture path={value} alt={label} use={use} /> : <Icon name="image" />}
                <span role="status">{uploading.busy ? translate('picture.uploading') : action}</span>
            </div>
            <p id={`${id}-note`} className={`text-sm ${error ? 'font-semibold text-danger' : 'text-muted'}`}>
                {error ?? hint}
            </p>
            {value && (
                <div>
                    <Button
                        onClick={() => {
                            onChange(null);
                        }}
                    >
                        {translate('remove')}
                    </Button>
                </div>
            )}
        </div>
    );
}
