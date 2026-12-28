export interface Storage {
    url: string;
    upload: (path: string, content: Buffer) => Promise<void>;
}

export const pictureHeaders = {
    'content-type': 'image/webp',
    'cache-control': 'public, max-age=31536000, immutable',
};
