import { z } from './zod.ts';
import { idInAddressSchema } from './ids.ts';

export const pictureUploadSchema = z.object({
    productId: idInAddressSchema.optional(),
});
