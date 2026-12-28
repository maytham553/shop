import { z } from 'zod';

export const pictureUploadSchema = z.object({
    productId: z.coerce.number().int().positive().optional(),
});
