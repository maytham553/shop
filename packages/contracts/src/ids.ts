import { z } from 'zod';

export const idSchema = z.int().positive().max(2_147_483_647);

export const idInAddressSchema = z.coerce.number<string>().pipe(idSchema);

export const idParamSchema = z.object({ id: idInAddressSchema });
