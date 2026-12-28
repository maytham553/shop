import { useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ActionBar } from '../../shared/action-bar.tsx';
import { errorText } from '../../shared/api.ts';
import { Button, buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import type { TextKey } from '../../shared/locale.ts';
import { Notice } from '../../shared/notice.tsx';
import { LoadError, PageMessage } from '../../shared/page-message.tsx';
import { openCamera, type CameraProblem } from './camera.ts';

type Reading = { finished: true } | { added: string } | { refused: TextKey };

interface ScannerProps<Found> {
    readonly find: (text: string) => Promise<Found>;
    readonly onFound: (found: Found) => Reading;
    readonly closeText: 'scan.search' | 'back';
    readonly onClose: () => void;
    readonly children?: ReactNode;
}

function watchTab(onChange: () => void) {
    document.addEventListener('visibilitychange', onChange);
    return () => {
        document.removeEventListener('visibilitychange', onChange);
    };
}

interface ProblemProps {
    readonly problem: CameraProblem;
    readonly closeText: 'scan.search' | 'back';
    readonly onClose: () => void;
    readonly onRetry: () => void;
}

function Problem({ problem, closeText, onClose, onRetry }: ProblemProps) {
    const translate = useTranslate();
    if (problem === 'failed') return <LoadError onRetry={onRetry} />;
    return (
        <PageMessage
            icon="camera"
            title={translate(`scan.${problem}`)}
            body={problem === 'blocked' && translate('scan.blocked.body')}
        >
            <Button kind="primary" onClick={onClose}>
                {translate(closeText)}
            </Button>
        </PageMessage>
    );
}

function Scanner<Found>({ find, onFound, closeText, onClose, children }: ScannerProps<Found>) {
    const translate = useTranslate();
    const titleId = useId();
    const dialog = useRef<HTMLDialogElement>(null);
    const video = useRef<HTMLVideoElement>(null);
    const [problem, setProblem] = useState<CameraProblem | null>(null);
    const [reading, setReading] = useState<{ tone: 'ok' | 'warn' | 'danger'; text: string } | null>(null);
    const [addedCount, setAddedCount] = useState(0);
    const isHidden = useSyncExternalStore(watchTab, () => document.hidden);

    function close() {
        dialog.current?.close();
    }

    const look = useEffectEvent(async (text: string) => {
        try {
            return { found: await find(text) };
        } catch (error) {
            return { error };
        }
    });

    const show = useEffectEvent((looked: { found: Found } | { error: unknown }) => {
        if ('error' in looked) {
            setReading({ tone: 'danger', text: errorText(looked.error, translate) });
            return 'continue';
        }
        const read = onFound(looked.found);
        if ('finished' in read) {
            close();
            return 'finish';
        }
        if ('added' in read) {
            if ('vibrate' in navigator) navigator.vibrate(60);
            setAddedCount((count) => count + 1);
            setReading({ tone: 'ok', text: read.added });
        } else {
            setReading({ tone: 'warn', text: translate(read.refused) });
        }
        return 'continue';
    });

    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    useEffect(() => {
        if (isHidden || problem || !video.current) return;
        return openCamera(video.current, {
            find: (text) => look(text),
            onFound: (looked) => show(looked),
            onProblem: setProblem,
        });
    }, [isHidden, problem]);

    return (
        <dialog
            ref={dialog}
            aria-labelledby={titleId}
            onClose={onClose}
            // A press here would take the text cursor out of the search field, and closing gives back only its focus.
            onMouseDown={(event) => {
                event.preventDefault();
            }}
            className="admin m-0 size-full max-h-none max-w-none bg-page text-ink"
        >
            <div className="mx-auto grid max-w-152 gap-4 px-4 pb-10 md:px-8 md:pt-6">
                <header className="flex min-h-15 items-center gap-3 py-1.5">
                    <button
                        type="button"
                        aria-label={translate('back')}
                        title={translate('back')}
                        className={`-ms-3 ${buttonStyle('icon')}`}
                        onClick={close}
                    >
                        <Icon name="back" />
                    </button>
                    <h1 id={titleId}>{translate('scan.open')}</h1>
                </header>
                {problem ? (
                    <Problem
                        problem={problem}
                        closeText={closeText}
                        onClose={close}
                        onRetry={() => {
                            setProblem(null);
                        }}
                    />
                ) : (
                    <>
                        <div className="relative aspect-4/3 overflow-hidden rounded-lg bg-ink">
                            <video ref={video} muted playsInline className="size-full object-cover" />
                            <div
                                key={addedCount}
                                className={`absolute inset-0 m-auto aspect-square h-[62%] rounded-lg border-3 border-paper shadow-[0_0_0_100vmax_rgb(0_0_0/.4)] ${addedCount > 0 ? 'animate-added' : ''}`}
                            />
                        </div>
                        <div role="status">
                            {reading ? (
                                <Notice tone={reading.tone} icon={reading.tone === 'ok' ? 'check' : 'alert'}>
                                    <bdi>{reading.text}</bdi>
                                </Notice>
                            ) : (
                                <p className="text-muted">{translate('scan.point')}</p>
                            )}
                        </div>
                    </>
                )}
                {children}
                {children !== undefined && !problem && (
                    <ActionBar>
                        <Button kind="primary" onClick={close}>
                            {translate('scan.done')}
                        </Button>
                    </ActionBar>
                )}
            </div>
        </dialog>
    );
}

interface ScanButtonProps<Found> extends Omit<ScannerProps<Found>, 'onClose'> {
    readonly kind: 'icon' | 'plain';
}

export function ScanButton<Found>({ kind, ...scanner }: ScanButtonProps<Found>) {
    const translate = useTranslate();
    const [isOpen, setIsOpen] = useState(false);
    const text = translate('scan.open');
    return (
        <>
            <Button
                kind={kind}
                title={kind === 'icon' ? text : undefined}
                aria-label={text}
                // Focus stays in the search field, because the Enter of a barcode reader would press the button again.
                onMouseDown={(event) => {
                    event.preventDefault();
                }}
                onClick={() => {
                    setIsOpen(true);
                }}
            >
                <Icon name="scan" />
                {kind === 'plain' && text}
            </Button>
            {isOpen && (
                <Scanner
                    {...scanner}
                    onClose={() => {
                        setIsOpen(false);
                    }}
                />
            )}
        </>
    );
}
