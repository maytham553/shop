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
    logo: { sizes: '10rem', shape: 'h-16 max-w-40 object-contain' },
};

interface PictureProps {
    readonly path: string;
    readonly alt: string;
    readonly use: keyof typeof uses;
}

export function Picture({ path, alt, use }: PictureProps) {
    const folder = `${usePicturesUrl()}/${path}`;
    const { sizes, shape } = uses[use];
    return (
        <img
            className={shape}
            loading={use === 'page' ? 'eager' : 'lazy'}
            sizes={sizes}
            srcSet={pictureWidths.map((width) => `${folder}/${String(width)}.webp ${String(width)}w`).join(', ')}
            src={`${folder}/600.webp`}
            alt={alt}
        />
    );
}
