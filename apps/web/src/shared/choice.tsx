import { useId, type ReactNode } from 'react';

interface Option<T extends string> {
    value: T;
    label: ReactNode;
    name?: string;
    disabled?: boolean;
}

interface ChoiceProps<T extends string> {
    readonly label: string;
    readonly hint?: string;
    readonly options: Option<T>[];
    readonly value: T | null;
    readonly onChange: (value: T) => void;
}

export function Choice<T extends string>({ label, hint, options, value, onChange }: ChoiceProps<T>) {
    const id = useId();
    return (
        <fieldset aria-describedby={hint && `${id}-hint`} className="min-w-0">
            <legend className="mb-1.5 font-medium">{label}</legend>
            <div className="flex flex-wrap gap-2">
                {options.map((option) => (
                    <label key={option.value} className="relative">
                        <input
                            type="radio"
                            name={id}
                            aria-label={option.name}
                            checked={option.value === value}
                            disabled={option.disabled}
                            onChange={() => {
                                onChange(option.value);
                            }}
                            className="peer absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
                        />
                        <span
                            className={`${option.name ? 'min-w-12 p-0.75' : 'min-w-16 px-4 py-2'} flex min-h-12 items-center justify-center gap-2 rounded-md border border-edge bg-paper font-medium peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent peer-checked:inset-ring peer-checked:inset-ring-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-disabled:bg-fill peer-disabled:line-through peer-disabled:opacity-45`}
                        >
                            {option.label}
                        </span>
                    </label>
                ))}
            </div>
            {hint && (
                <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
                    {hint}
                </p>
            )}
        </fieldset>
    );
}
