import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import { shareLink } from './share-link.ts';

interface ShareProductProps {
    readonly name: string;
    readonly address: string;
}

const neverChanges = () => () => undefined;

export function ShareProduct({ name, address }: ShareProductProps) {
    const translate = useTranslate();
    const isInBrowser = useSyncExternalStore(
        neverChanges,
        () => true,
        () => false,
    );
    const [isCopied, setIsCopied] = useState(false);

    useEffect(() => {
        if (!isCopied) return;
        const timer = setTimeout(() => {
            setIsCopied(false);
        }, 2000);
        return () => {
            clearTimeout(timer);
        };
    }, [isCopied]);

    async function share() {
        setIsCopied(await shareLink(name, location.origin + address));
    }

    return (
        <>
            <div className={`-me-3 text-muted ${isInBrowser ? '' : 'invisible'}`}>
                <Button
                    kind="icon"
                    aria-label={translate('product.share')}
                    title={translate('product.share')}
                    onClick={() => void share()}
                >
                    <Icon name="share" />
                </Button>
            </div>
            <div role="status" className="relative col-span-full">
                {isCopied && (
                    <span className="absolute inset-e-0 top-0 z-1 rounded-md bg-ink px-3 py-1 text-sm text-paper">
                        {translate('product.copied')}
                    </span>
                )}
            </div>
        </>
    );
}
