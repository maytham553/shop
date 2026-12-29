import { firstLetter } from '@shop/contracts';
import { Picture } from './picture.tsx';
import { withoutArticle } from './without-article.ts';

const letterSizes = {
    tile: 'size-18 rounded-lg text-[1.75rem] group-aria-[current]:border-2 group-aria-[current]:border-ink',
    small: 'size-11 rounded-md text-lg',
};

interface CategoryFaceProps {
    readonly category: { readonly name: string; readonly picture: string | null };
    readonly use: keyof typeof letterSizes;
    readonly eager?: boolean;
}

export function CategoryFace({ category: { name, picture }, use, eager }: CategoryFaceProps) {
    if (picture) return <Picture path={picture} alt="" use={use} eager={eager} />;
    return (
        <span
            aria-hidden="true"
            className={`grid flex-none place-items-center border border-transparent bg-accent-soft leading-none font-medium text-accent ${letterSizes[use]}`}
        >
            {firstLetter(withoutArticle(name))}
        </span>
    );
}
