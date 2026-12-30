import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { Notice } from '../../shared/notice.tsx';
import { Picture } from '../../shared/picture.tsx';
import { Left } from '../products/left.tsx';
import { Row, Rows } from '../rows.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { SearchInput, searchPause } from '../search-field.tsx';
import type { findVariants, SaleVariant } from './load.ts';

interface ProductSearchProps {
    readonly autoFocus: boolean;
    readonly find: typeof findVariants;
    readonly canAdd: (variant: SaleVariant) => boolean;
    readonly onAdd: (variant: SaleVariant) => void;
    readonly children: ReactNode;
}

export function ProductSearch({ autoFocus, find, canAdd, onAdd, children }: ProductSearchProps) {
    const translate = useTranslate();
    const searching = useSaving();
    const input = useRef<HTMLInputElement>(null);
    const latest = useRef('');
    const [text, setText] = useState('');
    const [found, setFound] = useState<Awaited<ReturnType<typeof findVariants>> | null>(null);

    function type(typed: string) {
        latest.current = typed;
        setText(typed);
        if (!typed.trim()) setFound(null);
    }

    function add(variant: SaleVariant) {
        onAdd(variant);
        type('');
        input.current?.focus();
    }

    async function search(typed: string, pressedEnter: boolean) {
        const results = await find(typed.trim());
        const isLatest = latest.current === typed;
        const [only, ...others] = results.variants;
        if (pressedEnter && only && others.length === 0 && canAdd(only)) {
            onAdd(only);
            if (isLatest) type('');
        } else if (isLatest) {
            setFound(results);
        }
    }

    const searchAfterPause = useEffectEvent(() => {
        void searching.run(() => search(text, false));
    });

    useEffect(() => {
        if (!text.trim()) return;
        const timer = setTimeout(() => {
            searchAfterPause();
        }, searchPause);
        return () => {
            clearTimeout(timer);
        };
    }, [text]);

    return (
        <div className="grid gap-3">
            <div className="flex items-center gap-3">
                <div className="flex-1">
                    <SearchInput
                        ref={input}
                        autoFocus={autoFocus}
                        label={translate('order.add')}
                        value={text}
                        onType={type}
                        onSearch={() => {
                            if (text.trim()) void searching.run(() => search(text, true));
                        }}
                    />
                </div>
                {children}
            </div>
            <ErrorNotice error={searching.error} />
            {found?.variants.length === 1 &&
                found.variants.some((only) => only.kind !== 'service' && !canAdd(only)) && (
                    <Notice tone="warn">{translate('error.not_enough_stock')}</Notice>
                )}
            {found?.variants.length === 0 && (
                <p role="status" className="py-2 text-muted">
                    {translate('store.none')}
                </p>
            )}
            {found && found.variants.length > 0 && (
                <Rows>
                    {found.variants.map((variant) => (
                        <Row
                            key={variant.id}
                            onPress={() => {
                                add(variant);
                            }}
                            disabled={!canAdd(variant)}
                            start={<Picture path={variant.picture} alt="" use="thumb" />}
                            title={<bdi>{variant.name}</bdi>}
                            detail={
                                variant.kind === 'service'
                                    ? translate('service')
                                    : variant.label && <bdi>{variant.label}</bdi>
                            }
                            end={
                                variant.price !== null &&
                                variant.left !== null && (
                                    <>
                                        <Money amount={variant.price} className="font-semibold" />
                                        <Left left={variant.left} />
                                    </>
                                )
                            }
                            action={<Icon name="plus" />}
                        />
                    ))}
                </Rows>
            )}
            {found?.hasMore && <p className="py-2 text-muted">{translate('order.add.more')}</p>}
        </div>
    );
}
