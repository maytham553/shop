import { Link, useLoaderData } from 'react-router';
import { buttonStyle } from '../../shared/button.tsx';
import { CategoryFace } from '../../shared/category-face.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { Page } from '../page.tsx';
import { rowsStyle } from '../rows.tsx';
import type { loadTree } from './load.ts';
import type { Category } from './tree.ts';

const rowStyle = 'flex min-h-18 items-center gap-3 py-3 pe-13';

interface CategoryRowProps {
    readonly category: Category;
}

function CategoryRow({ category }: CategoryRowProps) {
    const translate = useTranslate();
    const { id, name, inside, productsBelow } = category;
    const editText = `${translate('edit')}: ${name}`;
    const content = (
        <>
            <CategoryFace picture={category.picture} use="small" />
            <span className="grid min-w-0 flex-1 gap-0.5">
                <bdi className="font-medium wrap-anywhere">{name}</bdi>
                <span className="text-sm text-muted">{translate('cats.count', { n: productsBelow })}</span>
            </span>
        </>
    );
    return (
        <li className="relative">
            {inside.length === 0 ? (
                <div className={rowStyle}>{content}</div>
            ) : (
                <details>
                    <summary
                        className={`cursor-pointer list-none [&::-webkit-details-marker]:hidden [[open]>&>svg]:rotate-180 ${rowStyle}`}
                    >
                        {content}
                        <Icon name="down" className="size-5.5 text-muted" />
                    </summary>
                    <ul className="divide-y divide-line border-t border-line ps-5">
                        {inside.map((below) => (
                            <CategoryRow key={below.id} category={below} />
                        ))}
                    </ul>
                </details>
            )}
            <Link
                to={`/categories/${String(id)}`}
                aria-label={editText}
                title={translate('edit')}
                className={`absolute -inset-e-2 top-3 text-muted ${buttonStyle('icon')}`}
            >
                <Icon name="edit" />
            </Link>
        </li>
    );
}

export function CategoriesPage() {
    const translate = useTranslate();
    const tree = useLoaderData<typeof loadTree>();
    const add = (
        <Link to="/categories/new" className={buttonStyle('primary')}>
            <Icon name="plus" />
            {translate('add')}
        </Link>
    );
    return (
        <Page title={translate('cats')} back="/products" action={tree.length > 0 && add} narrow>
            {tree.length === 0 ? (
                <PageMessage icon="list" title={translate('cats.none')} body={translate('cats.none.body')}>
                    <Link to="/categories/new" className={buttonStyle('primary')}>
                        {translate('cat.add')}
                    </Link>
                </PageMessage>
            ) : (
                <ul className={rowsStyle}>
                    {tree.map((category) => (
                        <CategoryRow key={category.id} category={category} />
                    ))}
                </ul>
            )}
        </Page>
    );
}
