import type { ComponentProps } from 'react';

const kinds = {
    plain: 'border-edge bg-paper px-5 py-2 hover:bg-fill',
    primary:
        'border-accent bg-accent px-5 py-2 text-on-accent hover:bg-[color-mix(in_oklab,var(--color-accent)_88%,black)]',
    danger: 'border-danger/35 bg-paper px-5 py-2 text-danger hover:bg-fill',
    'danger-primary': 'border-danger bg-danger px-5 py-2 text-on-accent',
    icon: 'min-w-12 border-transparent hover:bg-fill',
};

export type ButtonKind = keyof typeof kinds;

export function buttonStyle(kind: ButtonKind = 'plain') {
    return `inline-flex min-h-12 flex-none items-center justify-center gap-2 rounded-md border text-center leading-tight font-medium disabled:border-line disabled:bg-fill disabled:text-muted ${kinds[kind]}`;
}

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className'> {
    kind?: ButtonKind;
}

export function Button({ kind, type = 'button', ...props }: Readonly<ButtonProps>) {
    return <button type={type} className={buttonStyle(kind)} {...props} />;
}
