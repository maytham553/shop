import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { usePauseAfter } from './pause.ts';

const confirmed = 'confirmed';

interface ConfirmDialogProps {
    readonly title: string;
    readonly body: ReactNode;
    readonly notice?: ReactNode;
    readonly confirm?: string;
    readonly onConfirm?: () => void;
    readonly onClose: () => void;
}

export function ConfirmDialog({ title, notice, body, confirm, onConfirm, onClose }: ConfirmDialogProps) {
    const translate = useTranslate();
    const paused = usePauseAfter();
    const id = useId();
    const dialog = useRef<HTMLDialogElement>(null);
    const back = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        dialog.current?.showModal();
        back.current?.focus();
    }, []);

    return (
        <dialog
            ref={dialog}
            role="alertdialog"
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-body`}
            onClose={({ currentTarget }) => {
                onClose();
                if (currentTarget.returnValue === confirmed) onConfirm?.();
            }}
            className="mt-auto w-full max-w-none rounded-t-lg bg-paper px-4 pt-6 pb-[max(--spacing(4),env(safe-area-inset-bottom))] text-ink backdrop:bg-ink/50 md:m-auto md:w-104 md:rounded-lg md:p-6"
        >
            <form method="dialog" className="grid gap-4">
                <h2 id={`${id}-title`}>{title}</h2>
                {notice}
                <p id={`${id}-body`}>{body}</p>
                <div className="grid gap-3">
                    {confirm && (
                        <Button type="submit" kind="danger-primary" value={confirmed} disabled={paused}>
                            {confirm}
                        </Button>
                    )}
                    <Button type="submit" ref={back}>
                        {translate('back')}
                    </Button>
                </div>
            </form>
        </dialog>
    );
}
