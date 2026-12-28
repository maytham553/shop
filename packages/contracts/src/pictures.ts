import { z } from 'zod';
import { idInAddressSchema } from './ids.ts';

export const pictureUploadSchema = z.object({
    productId: idInAddressSchema.optional(),
});
