import { bodyLimit } from 'hono/body-limit';
import { AppError } from '../errors.ts';

export const limitPicture = bodyLimit({
    maxSize: 25 * 1024 * 1024,
    onError: () => {
        throw new AppError('picture_too_large');
    },
});
