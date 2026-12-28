import { z } from 'zod';

export const pictureWidths = [240, 600, 1200] as const;

export const pictureUploadSchema = z.object({
    productId: z.coerce.number().int().positive().optional(),
});
