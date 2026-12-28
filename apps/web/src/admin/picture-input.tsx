import type { ComponentProps } from 'react';
import { useTranslate } from '../shared/context.tsx';
import type { useSaving } from './saving.tsx';

interface PictureInputProps extends Pick<
    ComponentProps<'input'>,
    'id' | 'aria-label' | 'aria-describedby' | 'disabled'
> {
    readonly uploading: ReturnType<typeof useSaving>;
    readonly missing?: boolean;
    readonly upload: (file: File) => Promise<string>;
    readonly onChange: (path: string) => void;
}

export function PictureInput({ uploading, missing = false, upload, onChange, ...input }: Readonly<PictureInputProps>) {
    const translate = useTranslate();
    const problem = missing ? translate('pick.image') : '';
    return (
        <input
            ref={(element) => {
                element?.setCustomValidity(uploading.busy ? translate('picture.uploading') : problem);
            }}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-invalid={uploading.error !== null}
            className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
            onClick={(event) => {
                if (uploading.busy) event.preventDefault();
            }}
            onChange={(event) => {
                const element = event.currentTarget;
                const [file] = element.files ?? [];
                if (!file) return;
                void uploading.run(async () => {
                    onChange(await upload(file));
                });
                element.value = '';
            }}
            {...input}
        />
    );
}
