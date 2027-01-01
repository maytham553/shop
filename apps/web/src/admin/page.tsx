import { createContext, use, type ReactNode } from 'react';
import { Link, useMatches, type RouteObject } from 'react-router';
import { buttonStyle } from '../shared/button.tsx';
import { ShopContext, useTranslate } from '../shared/context.tsx';
import { Icon, type IconName } from '../shared/icon.tsx';
import type { TextKey } from '../shared/locale.ts';
import { useIsMain } from './user.ts';

export interface Section {
    title: TextKey;
    icon: IconName;
    path: string;
    bar?: 'top' | 'bottom';
    rowTitle?: TextKey;
    pages: RouteObject[];
}

export const SectionsContext = createContext<Section[]>([]);

const tabsStyle = {
    bottom: {
        nav: 'fixed inset-x-0 bottom-0 z-5 flex bg-paper pb-[env(safe-area-inset-bottom)] md:hidden',
        link: 'grid flex-1 justify-items-center gap-0.5 py-2 text-[0.8125rem] max-[22rem]:text-xs leading-normal font-medium text-muted aria-[current]:text-accent',
    },
    top: {
        nav: 'ms-3 flex flex-none lg:ms-6 lg:gap-1',
        link: 'flex min-h-12 items-center rounded-md px-1.5 font-medium lg:px-4 text-muted hover:bg-fill aria-[current]:bg-accent-soft aria-[current]:text-accent',
    },
};

interface TabsProps {
    readonly place: keyof typeof tabsStyle;
}

function Tabs({ place }: TabsProps) {
    const translate = useTranslate();
    const sections = use(SectionsContext);
    const matches = useMatches();
    if (sections.length === 0) return null;
    return (
        <nav className={tabsStyle[place].nav}>
            {sections
                .filter(({ bar = place }) => bar === place)
                .map(({ title, icon, path }) => (
                    <Link
                        key={path}
                        to={path}
                        aria-current={matches.some(({ id }) => id === path) ? 'page' : undefined}
                        className={tabsStyle[place].link}
                    >
                        {place === 'bottom' && <Icon name={icon} />}
                        {translate(title)}
                    </Link>
                ))}
        </nav>
    );
}

interface PageProps {
    readonly title?: string;
    readonly back?: string;
    readonly phoneBack?: string;
    readonly action?: ReactNode;
    readonly narrow?: boolean;
    readonly children: ReactNode;
}

export function Page({ title, back, phoneBack, action, narrow = false, children }: PageProps) {
    const translate = useTranslate();
    const shopName = use(ShopContext)?.name ?? translate('admin.title');
    const isMain = useIsMain();
    const backTo = back ?? phoneBack;
    const width = `mx-auto w-full px-4 md:px-8 ${narrow ? 'max-w-152' : 'max-w-296'}`;
    return (
        <div
            className={`admin flex min-h-dvh flex-col bg-page print:block print:min-h-0 print:bg-paper ${backTo ? '' : 'has-tabs max-md:pb-16'}`}
        >
            <title>{title ?? shopName}</title>
            <header className="sticky top-0 z-5 border-b border-line bg-page print:hidden">
                <div className="hidden min-h-15 items-center bg-paper px-[max(--spacing(8),calc((100%-74rem)/2+--spacing(8)))] py-1.5 md:flex">
                    <bdi className="truncate text-lg font-semibold">{shopName}</bdi>
                    <Tabs place="top" />
                    {isMain && (
                        <a
                            href="/"
                            target="_blank"
                            aria-label={translate('more.store')}
                            title={translate('more.store')}
                            className="ms-auto flex min-h-12 min-w-11 flex-none items-center justify-center gap-2 font-medium text-muted hover:text-ink max-xl:-me-3"
                        >
                            <Icon name="shop" />
                            <span className="max-xl:hidden">{translate('more.store')}</span>
                        </a>
                    )}
                </div>
                <div
                    className={`flex min-h-15 items-center gap-3 py-1.5 ${title ? 'md:min-h-21 md:pt-6' : 'md:hidden'} ${width}`}
                >
                    {backTo && (
                        <Link
                            to={backTo}
                            aria-label={translate('back')}
                            title={translate('back')}
                            className={`-ms-3 ${back ? '' : 'md:hidden'} ${buttonStyle('icon')}`}
                        >
                            <Icon name="back" />
                        </Link>
                    )}
                    {title ? (
                        <h1 className="min-w-0 flex-1 wrap-anywhere">
                            <bdi>{title}</bdi>
                        </h1>
                    ) : (
                        <bdi className="text-lg font-semibold">{shopName}</bdi>
                    )}
                    {action}
                </div>
            </header>
            <main
                className={`grid flex-1 content-start gap-8 pt-4 pb-10 md:pt-8 print:block print:max-w-none print:p-0 ${width}`}
            >
                {children}
            </main>
            {!backTo && <Tabs place="bottom" />}
        </div>
    );
}
