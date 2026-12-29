import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '../shared/button.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import { Notice } from '../shared/notice.tsx';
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
    const [result, setResult] = useState<'copied' | 'refused' | null>(null);

    useEffect(() => {
        if (result !== 'copied') return;
        const timer = setTimeout(() => {
            setResult(null);
        }, 2000);
        return () => {
            clearTimeout(timer);
        };
    }, [result]);

    async function share() {
        setResult(await shareLink(name, location.origin + address));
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
                {result === 'copied' && (
                    <span className="absolute inset-e-0 top-0 z-1 rounded-md bg-ink px-3 py-1 text-sm text-paper">
                        {translate('product.copied')}
                    </span>
                )}
                {result === 'refused' && (
                    <Notice icon="info">
                        {translate('product.copy')}
                        <bdi dir="ltr" className="wrap-anywhere select-all">
                            {location.origin + address}
                        </bdi>
                    </Notice>
                )}
            </div>
        </>
    );
}
