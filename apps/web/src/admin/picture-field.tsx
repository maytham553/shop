import { useId } from 'react';
import { errorText } from '../shared/api.ts';
import { Button } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import { Picture } from '../shared/picture.tsx';
import { useSaving } from './saving.tsx';

interface PictureFieldProps {
    readonly label: string;
    readonly hint: string;
    readonly value: string | null;
    readonly upload: (file: File) => Promise<string>;
    readonly onChange: (value: string | null) => void;
}

export function PictureField({ label, hint, value, upload, onChange }: PictureFieldProps) {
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
            <div className="relative grid min-h-24 place-content-center justify-items-center gap-1 rounded-md border border-dashed border-muted bg-paper p-3 font-medium text-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
                <input
                    ref={(input) => {
                        input?.setCustomValidity(uploading.busy ? translate('picture.uploading') : '');
                    }}
                    id={id}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-describedby={`${id}-note`}
                    aria-invalid={error !== null}
                    className="absolute inset-0 cursor-pointer opacity-0"
                    onClick={(event) => {
                        if (uploading.busy) event.preventDefault();
                    }}
                    onChange={(event) => {
                        const input = event.currentTarget;
                        const [file] = input.files ?? [];
                        if (!file) return;
                        void uploading.run(async () => {
                            onChange(await upload(file));
                        });
                        input.value = '';
                    }}
                />
                {value ? <Picture path={value} alt={label} use="logo" /> : <Icon name="image" />}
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
