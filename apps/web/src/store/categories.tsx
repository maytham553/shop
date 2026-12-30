import { listingAddress, type Listing } from '@shop/contracts';
import { Fragment, type ReactNode } from 'react';
import { CategoryFace } from '../shared/category-face.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Icon } from '../shared/icon.tsx';
import type { Category } from './api.ts';
import { showOpenCategory } from './show-open-category.ts';

const firstOnScreen = 5;

interface TileProps {
    readonly listing: Listing;
    readonly isOpen: boolean;
    readonly narrow?: boolean;
    readonly children: ReactNode;
}

function Tile({ listing, isOpen, narrow = false, children }: TileProps) {
    return (
        <a
            href={listingAddress(listing)}
            aria-current={isOpen ? 'page' : undefined}
            className={`group grid flex-none content-start justify-items-center gap-1.5 text-center text-[0.8125rem] leading-[1.4] -outline-offset-3 aria-[current]:font-semibold ${narrow ? 'w-14' : 'w-20'}`}
        >
            {children}
        </a>
    );
}

interface CategoriesProps {
    readonly above: Category[];
    readonly row: Category[];
    readonly listing: Listing;
}

export function Categories({ above, row, listing }: CategoriesProps) {
    const translate = useTranslate();
    if (row.length === 0) return null;
    const start = { ...listing, before: undefined };
    return (
        <>
            <nav
                id="categories"
                aria-label={translate('cats')}
                className="-mx-4 flex gap-1 overflow-x-auto ps-4 pe-8 [scrollbar-width:none] max-md:scroll-ps-4 max-md:scroll-pe-8 max-md:fading-ends md:mx-0 md:flex-wrap md:gap-y-3 md:px-0"
            >
                <Tile listing={{ ...start, category: undefined }} isOpen={!listing.category} narrow>
                    <span className="grid h-18 w-14 place-items-center rounded-lg border border-edge bg-fill group-aria-[current]:border-2 group-aria-[current]:border-ink">
                        <Icon name="grid" />
                    </span>
                    {translate('cats.all')}
                </Tile>
                {[...above, ...row].map((category, index) => (
                    <Fragment key={category.id}>
                        <Tile listing={{ ...start, category: category.id }} isOpen={category.id === listing.category}>
                            <CategoryFace picture={category.picture} use="tile" eager={index < firstOnScreen} />
                            <bdi className="line-clamp-2 max-w-full pb-0.5 wrap-anywhere">{category.name}</bdi>
                        </Tile>
                        {index < above.length - 1 && <Icon name="go" className="-mx-1 h-18 w-4.5 text-muted" />}
                        {index === above.length - 1 && <span className="mx-2 h-18 w-px flex-none bg-edge" />}
                    </Fragment>
                ))}
            </nav>
            <script dangerouslySetInnerHTML={{ __html: `(${showOpenCategory.toString()})()` }} />
        </>
    );
}
