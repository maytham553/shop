import { productLimits } from '@shop/contracts';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Icon } from '../shared/icon.tsx';
import { inputStyle } from './field.tsx';

const pause = 300;

interface SearchFieldProps {
    readonly label: string;
    readonly searched: string;
}

export function SearchField({ label, searched }: SearchFieldProps) {
    const [, setAddress] = useSearchParams();
    const [field, setField] = useState({ text: searched, searched, sent: searched });
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    if (field.searched !== searched) {
        const text = searched === field.sent ? field.text : searched;
        setField({ text, searched, sent: searched });
    }

    useEffect(
        () => () => {
            clearTimeout(timer.current);
        },
        [],
    );

    function search(text: string) {
        clearTimeout(timer.current);
        const sent = text.trim();
        setField((current) => ({ ...current, sent }));
        setAddress(sent ? { q: sent } : {}, { replace: true });
    }

    return (
        <form
            role="search"
            className="relative"
            onSubmit={(event) => {
                event.preventDefault();
                search(field.text);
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
                    const text = event.target.value;
                    setField((current) => ({ ...current, text }));
                    clearTimeout(timer.current);
                    timer.current = setTimeout(() => {
                        search(text);
                    }, pause);
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.select();
                }}
            />
        </form>
    );
}
