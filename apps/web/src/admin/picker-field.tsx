import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import { Field, inputStyle } from './field.tsx';

const roomForPanel = 400;

interface Items<T extends { code: string }> {
    readonly items: T[];
    readonly show: (item: T) => ReactNode;
    readonly search: (items: T[], typed: string) => T[];
    readonly searchLabel: string;
}

interface PanelProps<T extends { code: string }> extends Items<T> {
    readonly value: string;
    readonly focusSearch: boolean;
    readonly onPick: (code: string) => void;
}

function Panel<T extends { code: string }>({
    items,
    show,
    search,
    searchLabel,
    value,
    focusSearch,
    onPick,
}: PanelProps<T>) {
    const translate = useTranslate();
    const id = useId();
    const [query, setQuery] = useState('');
    const [active, setActive] = useState<string | undefined>(value);
    const shown = search(items, query);
    const optionId = (code: string) => `${id}-${code}`;

    useEffect(() => {
        if (active) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
    }, [id, active]);

    function onKeyDown(event: KeyboardEvent) {
        const at = shown.findIndex(({ code }) => code === active);
        if (event.key === 'ArrowDown') setActive(shown[Math.min(at + 1, shown.length - 1)]?.code);
        else if (event.key === 'ArrowUp') setActive(shown[Math.max(at - 1, 0)]?.code);
        else if (event.key === 'Enter') {
            if (active) onPick(active);
        } else return;
        event.preventDefault();
    }

    return (
        <>
            <div className="relative">
                <Icon name="search" className="absolute inset-s-3 top-3.25 size-5.5 text-muted" />
                <input
                    role="combobox"
                    aria-expanded="true"
                    aria-autocomplete="list"
                    aria-controls={`${id}-list`}
                    aria-activedescendant={active && optionId(active)}
                    aria-label={searchLabel}
                    placeholder={searchLabel}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    autoFocus={focusSearch}
                    className={`${inputStyle} ps-11`}
                    value={query}
                    onChange={(event) => {
                        const typed = event.target.value;
                        setQuery(typed);
                        setActive(typed.trim() ? search(items, typed)[0]?.code : value);
                    }}
                    onKeyDown={onKeyDown}
                />
            </div>
            <ul
                role="listbox"
                id={`${id}-list`}
                aria-label={searchLabel}
                className="mt-2 max-h-62 overflow-y-auto overscroll-contain"
            >
                {shown.map((item) => (
                    <li
                        key={item.code}
                        role="option"
                        id={optionId(item.code)}
                        aria-selected={item.code === value}
                        onClick={() => {
                            onPick(item.code);
                        }}
                        className={`flex min-h-11 cursor-pointer items-center justify-between rounded-[calc(var(--radius-md)-4px)] px-3 aria-selected:font-medium aria-selected:text-accent ${item.code === active ? 'bg-fill' : ''}`}
                    >
                        {show(item)}
                        {item.code === value && <Icon name="check" />}
                    </li>
                ))}
            </ul>
            <p role="status" className="px-3 text-muted not-empty:py-3">
                {shown.length === 0 && translate('store.none')}
            </p>
        </>
    );
}

interface PickerFieldProps<T extends { code: string }> extends Items<T> {
    readonly label: string;
    readonly hint?: string;
    readonly placeholder?: string;
    readonly showChosen?: (item: T) => ReactNode;
    readonly value: string;
    readonly onChange: (code: string) => void;
}

export function PickerField<T extends { code: string }>({
    label,
    hint,
    placeholder,
    value,
    onChange,
    showChosen,
    ...list
}: PickerFieldProps<T>) {
    const box = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const [panel, setPanel] = useState<{ above: boolean; focusSearch: boolean } | null>(null);
    const chosen = list.items.find(({ code }) => code === value);

    useEffect(() => {
        if (!panel) return;
        const closeOutside = (event: Event) => {
            if (!box.current?.contains(event.target as Node)) setPanel(null);
        };
        document.addEventListener('click', closeOutside);
        document.addEventListener('focusin', closeOutside);
        return () => {
            document.removeEventListener('click', closeOutside);
            document.removeEventListener('focusin', closeOutside);
        };
    }, [panel]);

    function open(focusSearch: boolean) {
        const { top = 0, bottom = 0 } = button.current?.getBoundingClientRect() ?? {};
        setPanel({ above: innerHeight - bottom < roomForPanel && top > roomForPanel, focusSearch });
    }

    function close() {
        setPanel(null);
        button.current?.focus();
    }

    return (
        <Field label={label} hint={hint}>
            {(control) => (
                <div
                    ref={box}
                    className="relative"
                    onKeyDown={(event) => {
                        if (event.key === 'Escape' && panel) close();
                    }}
                >
                    <button
                        ref={button}
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={panel !== null}
                        className={`${inputStyle} flex items-center justify-between gap-2`}
                        onClick={() => {
                            if (panel) close();
                            else open(matchMedia('(pointer: fine)').matches);
                        }}
                        onKeyDown={(event) => {
                            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
                            event.preventDefault();
                            open(true);
                        }}
                        {...control}
                        aria-labelledby={`${control.id}-label ${control.id}-value`}
                    >
                        <span id={`${control.id}-value`}>
                            {chosen ? (
                                (showChosen ?? list.show)(chosen)
                            ) : (
                                <span className="text-muted">{placeholder}</span>
                            )}
                        </span>
                        <Icon name="down" className="size-5.5 text-muted" />
                    </button>
                    {!chosen && (
                        <input
                            required
                            tabIndex={-1}
                            aria-label={label}
                            value=""
                            onChange={() => undefined}
                            className="pointer-events-none absolute inset-0 -z-1 opacity-0"
                        />
                    )}
                    {panel && (
                        <div
                            className={`absolute inset-x-0 z-6 rounded-md border border-edge bg-paper p-2 shadow-[0_4px_12px] shadow-ink/10 ${panel.above ? 'bottom-[calc(100%+4px)]' : 'top-[calc(100%+4px)]'}`}
                        >
                            <Panel
                                {...list}
                                key={String(panel.focusSearch)}
                                value={value}
                                focusSearch={panel.focusSearch}
                                onPick={(code) => {
                                    onChange(code);
                                    close();
                                }}
                            />
                        </div>
                    )}
                </div>
            )}
        </Field>
    );
}
