import { pictureWidths } from '@shop/contracts';
import { usePicturesUrl } from './context.tsx';

const uses = {
    thumb: { sizes: '4rem', shape: 'aspect-square bg-fill size-16 flex-none rounded-md object-cover' },
    cover: { sizes: '6rem', shape: 'aspect-square bg-fill size-24 flex-none rounded-lg object-cover' },
    list: {
        sizes: '(min-width: 64rem) 13rem, (min-width: 48rem) 33vw, 50vw',
        shape: 'aspect-square bg-fill w-full rounded-lg object-cover',
    },
    page: {
        sizes: '(min-width: 48rem) min(50vw, 34rem), 100vw',
        shape: 'aspect-square bg-fill w-full rounded-lg object-cover',
    },
    option: { sizes: '5rem', shape: 'aspect-square bg-fill w-full rounded-sm object-cover' },
    logo: { sizes: '10rem', shape: 'h-16 max-w-40 object-contain' },
};

interface PictureProps {
    readonly path: string;
    readonly alt: string;
    readonly use: keyof typeof uses;
    readonly eager?: boolean;
}

export function Picture({ path, alt, use, eager = use === 'page' || use === 'logo' }: PictureProps) {
    const folder = `${usePicturesUrl()}/${path}`;
    const { sizes, shape } = uses[use];
    return (
        <img
            className={shape}
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={use === 'page' ? 'high' : undefined}
            sizes={sizes}
            srcSet={pictureWidths.map((width) => `${folder}/${String(width)}.webp ${String(width)}w`).join(', ')}
            src={`${folder}/600.webp`}
            alt={alt}
        />
    );
}
