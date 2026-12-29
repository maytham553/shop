import { useState, type MouseEvent, type ReactNode } from 'react';
import { ActionBar } from '../shared/action-bar.tsx';
import { Badge } from '../shared/badge.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Money } from '../shared/money.tsx';
import { Picture } from '../shared/picture.tsx';
import { AddToCart } from './add-to-cart.tsx';
import { productAddress } from './addresses.ts';
import type { Product } from './api.ts';
import { isPlainPress } from './plain-press.ts';
import { ShareProduct } from './share-product.tsx';

type Variant = Product['variants'][number];

interface OptionsProps {
    readonly label: ReactNode;
    readonly children: ReactNode;
}

function Options({ label, children }: OptionsProps) {
    return (
        <fieldset className="min-w-0">
            <legend className="mb-1.5">{label}</legend>
            <div className="flex flex-wrap gap-2">{children}</div>
        </fieldset>
    );
}

interface OptionProps {
    readonly address: string | undefined;
    readonly isOpen: boolean;
    readonly onOpen: () => void;
    readonly className: string;
    readonly children: ReactNode;
}

function Option({ address, isOpen, onOpen, className, children }: OptionProps) {
    function open(event: MouseEvent) {
        if (!isPlainPress(event)) return;
        event.preventDefault();
        history.replaceState(history.state, '', address);
        onOpen();
    }

    return (
        <a
            href={address}
            role={address ? undefined : 'link'}
            aria-disabled={address ? undefined : true}
            aria-current={isOpen ? 'true' : undefined}
            onClick={address ? open : undefined}
            className={`flex min-h-12 items-center justify-center rounded-md border border-edge bg-paper font-medium aria-disabled:bg-fill aria-disabled:line-through aria-disabled:opacity-45 aria-[current]:border-accent aria-[current]:bg-accent-soft aria-[current]:text-accent aria-[current]:inset-ring aria-[current]:inset-ring-accent ${className}`}
        >
            {children}
        </a>
    );
}

export interface ProductViewProps {
    readonly product: Product;
    readonly firstVariant: Variant;
}

export function ProductView({ product, firstVariant }: ProductViewProps) {
    const translate = useTranslate();
    const [open, setOpen] = useState(firstVariant);
    const { colors, values, variants } = product;
    const openColor = colors.find(({ id }) => id === open.colorId);
    const isSoldOut = open.left === 0;

    function variantIn(colorId: number) {
        const inColor = variants.filter((variant) => variant.colorId === colorId);
        const sameValue = inColor.filter(({ valueId }) => valueId === open.valueId);
        return [...sameValue, ...inColor].find(({ left }) => left > 0) ?? sameValue[0] ?? open;
    }

    return (
        <div className="grid gap-5 md:grid-cols-2 md:items-start md:gap-10">
            <div className={isSoldOut ? 'opacity-45' : ''}>
                {openColor && (
                    <Picture
                        path={openColor.picture}
                        alt={[product.name, openColor.name].filter(Boolean).join(' · ')}
                        use="page"
                    />
                )}
            </div>
            <div className="grid gap-4">
                <div className="grid justify-items-start gap-1">
                    <h1 className="wrap-anywhere">
                        <bdi>{product.name}</bdi>
                    </h1>
                    <div className="grid w-full grid-cols-[minmax(0,1fr)_auto]">
                        <div className="flex min-h-12 flex-wrap items-center gap-3">
                            <Money amount={product.price} className="text-2xl font-semibold" />
                            {isSoldOut && <Badge tone="danger">{translate('store.out')}</Badge>}
                        </div>
                        <ShareProduct key={open.id} name={product.name} address={productAddress(product.id, open.id)} />
                    </div>
                </div>
                {openColor?.name && (
                    <Options
                        label={
                            <>
                                <span className="font-medium">{translate('product.color')}</span>{' '}
                                <bdi className="text-muted">{openColor.name}</bdi>
                            </>
                        }
                    >
                        {colors.map(({ id, name, picture }) => {
                            const variant = variantIn(id);
                            return (
                                <Option
                                    key={id}
                                    address={productAddress(product.id, variant.id)}
                                    isOpen={id === open.colorId}
                                    onOpen={() => {
                                        setOpen(variant);
                                    }}
                                    className={`w-20 p-0.75 ${variant.left === 0 ? 'opacity-45' : ''}`}
                                >
                                    <Picture path={picture} alt={name ?? ''} use="option" />
                                </Option>
                            );
                        })}
                    </Options>
                )}
                {values.length > 0 && (
                    <Options label={<bdi className="font-medium">{product.optionName}</bdi>}>
                        {variants
                            .filter(({ colorId }) => colorId === open.colorId)
                            .map((variant) => (
                                <Option
                                    key={variant.id}
                                    address={variant.left > 0 ? productAddress(product.id, variant.id) : undefined}
                                    isOpen={variant.id === open.id}
                                    onOpen={() => {
                                        setOpen(variant);
                                    }}
                                    className="min-w-16 px-4 py-2"
                                >
                                    <bdi>{values.find(({ id }) => id === variant.valueId)?.name}</bdi>
                                </Option>
                            ))}
                    </Options>
                )}
                <ActionBar>
                    <AddToCart key={open.id} variant={open} />
                </ActionBar>
                {product.description && (
                    <p className="mt-2 wrap-anywhere whitespace-pre-line text-muted">
                        <bdi>{product.description}</bdi>
                    </p>
                )}
            </div>
        </div>
    );
}
