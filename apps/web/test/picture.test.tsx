import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Picture, PicturesUrl } from '../src/shared/picture.tsx';

it('offers the three versions from the picture storage', () => {
    const html = renderToStaticMarkup(
        <PicturesUrl value="https://pictures.example">
            <Picture path="products/12/k7x2m9" alt="1" use="list" />
        </PicturesUrl>,
    );
    const folder = 'https://pictures.example/products/12/k7x2m9';
    expect(html).toContain(
        `srcSet="${folder}/240.webp 240w, ${folder}/600.webp 600w, ${folder}/1200.webp 1200w" src="${folder}/600.webp" alt="1"`,
    );
});
