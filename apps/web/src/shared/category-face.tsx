import { Icon } from './icon.tsx';
import { Picture } from './picture.tsx';

const emptyFaces = {
    tile: {
        box: 'size-18 rounded-lg group-aria-[current]:border-2 group-aria-[current]:border-ink',
        icon: 'size-9 stroke-[1.5]!',
    },
    small: { box: 'size-11 rounded-md', icon: 'size-6 stroke-[1.5]!' },
};

interface CategoryFaceProps {
    readonly picture: string | null;
    readonly use: keyof typeof emptyFaces;
    readonly eager?: boolean;
}

export function CategoryFace({ picture, use, eager }: CategoryFaceProps) {
    if (picture) return <Picture path={picture} alt="" use={use} eager={eager} />;
    const { box, icon } = emptyFaces[use];
    return (
        <span
            className={`grid flex-none place-items-center border border-edge bg-fill text-[color-mix(in_oklab,var(--color-muted)_70%,white)] ${box}`}
        >
            <Icon name="picture" className={icon} />
        </span>
    );
}
