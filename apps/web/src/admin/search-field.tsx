import { productLimits } from '@shop/contracts';
import { useEffect, useEffectEvent, useState } from 'react';
import { useNavigation, useSearchParams } from 'react-router';
import { Icon } from '../shared/icon.tsx';
import { inputStyle } from './field.tsx';

const pause = 300;
const searching = 'searching';

interface SearchFieldProps {
    readonly label: string;
    readonly searched: string;
}

export function SearchField({ label, searched }: SearchFieldProps) {
    const [, setAddress] = useSearchParams();
    const [field, setField] = useState({ text: searched, searched, sent: searched });
    const { location: next } = useNavigation();
    const isLeaving = next !== undefined && next.state !== searching;

    if (field.searched !== searched) {
        const text = searched === field.sent ? field.text : searched;
        setField({ text, searched, sent: searched });
    }

    function search() {
        const sent = field.text.trim();
        setField({ ...field, sent });
        setAddress(sent ? { q: sent } : {}, { replace: true, state: searching });
    }

    const searchAfterPause = useEffectEvent(() => {
        if (!isLeaving) search();
    });

    useEffect(() => {
        if (field.text.trim() === field.sent) return;
        const timer = setTimeout(() => {
            searchAfterPause();
        }, pause);
        return () => {
            clearTimeout(timer);
        };
    }, [field.text, field.sent]);

    return (
        <form
            role="search"
            className="relative"
            onSubmit={(event) => {
                event.preventDefault();
                search();
            }}
        >
            <Icon name="search" className="absolute inset-s-3 top-3.25 size-5.5 text-muted" />
            <input
                type="search"
                aria-label={label}
                placeholder={label}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={productLimits.search}
                className={`${inputStyle} ps-11 [&::-webkit-search-cancel-button]:hidden`}
                value={field.text}
                onChange={(event) => {
                    setField({ ...field, text: event.target.value });
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.select();
                }}
            />
        </form>
    );
}
