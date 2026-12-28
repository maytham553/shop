import { useEffect, useState } from 'react';

const readingPause = 1000;

export function usePauseAfter(shown = 0) {
    const [read, setRead] = useState<number | null>(null);
    useEffect(() => {
        const timer = setTimeout(() => {
            setRead(shown);
        }, readingPause);
        return () => {
            clearTimeout(timer);
        };
    }, [shown]);
    return read !== shown;
}
