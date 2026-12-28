import { pictureWidths } from '@shop/contracts';
import { createContext, useContext } from 'react';

export const PicturesUrl = createContext('');

const uses = {
    thumb: { sizes: '4rem', shape: 'size-16 flex-none rounded-md' },
    list: { sizes: '(min-width: 64rem) 13rem, (min-width: 48rem) 33vw, 50vw', shape: 'w-full rounded-lg' },
    page: { sizes: '(min-width: 48rem) min(50vw, 34rem), 100vw', shape: 'w-full rounded-lg' },
};

interface PictureProps {
    readonly path: string;
    readonly alt: string;
    readonly use: keyof typeof uses;
}

export function Picture({ path, alt, use }: PictureProps) {
    const folder = `${useContext(PicturesUrl)}/${path}`;
    const { sizes, shape } = uses[use];
    return (
        <img
            className={`aspect-square bg-[#e9ebee] object-cover ${shape}`}
            loading={use === 'page' ? 'eager' : 'lazy'}
            sizes={sizes}
            srcSet={pictureWidths.map((width) => `${folder}/${String(width)}.webp ${String(width)}w`).join(', ')}
            src={`${folder}/600.webp`}
            alt={alt}
        />
    );
}
