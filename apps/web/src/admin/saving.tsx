import { useState } from 'react';
import { errorText } from '../shared/api.ts';
import { useTranslate } from '../shared/context.tsx';
import { Notice } from '../shared/notice.tsx';

type State = 'idle' | 'saving' | 'changed while saving' | 'saved' | { error: unknown };

export function useSaving() {
    const [state, setState] = useState<State>('idle');
    return {
        busy: state === 'saving' || state === 'changed while saving',
        saved: state === 'saved',
        error: typeof state === 'object' ? state.error : null,
        clear: () => {
            setState((current) =>
                current === 'saving' || current === 'changed while saving' ? 'changed while saving' : 'idle',
            );
        },
        run: async (work: () => Promise<unknown>) => {
            setState('saving');
            try {
                await work();
                setState((current) => (current === 'saving' ? 'saved' : 'idle'));
            } catch (error) {
                setState({ error });
            }
        },
    };
}

interface ErrorNoticeProps {
    readonly error: unknown;
}

export function ErrorNotice({ error }: ErrorNoticeProps) {
    const translate = useTranslate();
    return error === null ? null : <Notice tone="danger">{errorText(error, translate)}</Notice>;
}
