import { useId, type ComponentProps, type ReactNode } from 'react';

export const inputStyle =
    'min-h-12 w-full rounded-md border border-edge bg-paper px-3 py-2 text-page-start placeholder:text-muted aria-invalid:border-danger disabled:border-line disabled:bg-fill disabled:text-muted';

interface FieldTexts {
    readonly label: string;
    readonly hint?: string | undefined;
    readonly error?: string | undefined;
}

interface ControlProps {
    id: string;
    'aria-describedby': string | undefined;
    'aria-invalid': boolean;
}

interface FieldProps extends FieldTexts {
    readonly labelHidden?: boolean | undefined;
    readonly children: (control: ControlProps) => ReactNode;
}

export function Field({ label, labelHidden, hint, error, children }: FieldProps) {
    const id = useId();
    const note = error ?? hint;
    return (
        <div className="grid gap-1.5">
            <label id={`${id}-label`} htmlFor={id} className={labelHidden ? 'sr-only' : 'font-medium'}>
                {label}
            </label>
            {children({ id, 'aria-describedby': note && `${id}-note`, 'aria-invalid': error !== undefined })}
            {note && (
                <p id={`${id}-note`} className={`text-sm ${error ? 'font-semibold text-danger' : 'text-muted'}`}>
                    {note}
                </p>
            )}
        </div>
    );
}

interface UnitInputProps extends Omit<ComponentProps<'input'>, 'className' | 'dir'> {
    readonly unit: string;
}

export function UnitInput({ unit, ...input }: Readonly<UnitInputProps>) {
    return (
        <div className="relative">
            <input
                dir="ltr"
                className={`${inputStyle} in-[[dir=ltr]]:pe-14 in-[[dir=rtl]]:ps-14 tabular-nums`}
                {...input}
            />
            <span className="pointer-events-none absolute inset-e-3 top-3 text-muted">{unit}</span>
        </div>
    );
}

interface TextFieldProps extends FieldTexts, Omit<ComponentProps<'input'>, 'className' | 'id'> {}

export function TextField({ label, hint, error, ...input }: Readonly<TextFieldProps>) {
    return (
        <Field label={label} hint={hint} error={error}>
            {(control) => <input dir="auto" className={inputStyle} {...input} {...control} />}
        </Field>
    );
}

interface CheckFieldProps extends Pick<ComponentProps<'input'>, 'checked' | 'onChange'> {
    readonly label: string;
    readonly hint: string;
}

export function CheckField({ label, hint, ...input }: Readonly<CheckFieldProps>) {
    const id = useId();
    return (
        <label className="flex min-h-12 cursor-pointer items-start gap-3">
            <input
                type="checkbox"
                aria-labelledby={`${id}-label`}
                aria-describedby={`${id}-note`}
                className="size-6 flex-none cursor-pointer accent-accent"
                {...input}
            />
            <span className="grid">
                <span id={`${id}-label`} className="font-medium">
                    {label}
                </span>
                <span id={`${id}-note`} className="text-sm text-muted">
                    {hint}
                </span>
            </span>
        </label>
    );
}
