import { pageSize } from '@shop/contracts';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Button } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Rows } from './rows.tsx';
import { ErrorNotice, useSaving } from './saving.tsx';

interface LoadMoreProps {
    readonly load: () => Promise<void>;
}

function LoadMore({ load }: LoadMoreProps) {
    const translate = useTranslate();
    const loading = useSaving();
    const end = useRef<HTMLDivElement>(null);
    const loadOnce = useEffectEvent(() => {
        if (!loading.busy) void loading.run(load);
    });

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry?.isIntersecting) loadOnce();
            },
            { rootMargin: '600px' },
        );
        if (end.current) observer.observe(end.current);
        return () => {
            observer.disconnect();
        };
    }, []);

    return (
        <div ref={end} className="grid gap-3">
            <ErrorNotice error={loading.error} />
            {loading.error !== null && <Button onClick={() => void loading.run(load)}>{translate('retry')}</Button>}
        </div>
    );
}

interface LongRowsProps<T extends { id: number }> {
    readonly first: T[];
    readonly loadAfter: (id: number, last: T) => Promise<T[]>;
    readonly children: (row: T) => ReactNode;
}

export function LongRows<T extends { id: number }>({ first, loadAfter, children }: LongRowsProps<T>) {
    const [list, setList] = useState({ first, rows: first, complete: first.length < pageSize });
    if (list.first !== first) setList({ first, rows: first, complete: first.length < pageSize });
    const last = list.rows.at(-1);

    async function loadNext(last: T) {
        const next = await loadAfter(last.id, last);
        setList((current) =>
            current.first === first
                ? { first, rows: [...current.rows, ...next], complete: next.length < pageSize }
                : current,
        );
    }

    return (
        <>
            <Rows>{list.rows.map((row) => children(row))}</Rows>
            {last && !list.complete && <LoadMore key={last.id} load={() => loadNext(last)} />}
        </>
    );
}
