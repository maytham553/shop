import { z } from './zod.ts';
import { maxId } from './max-id.ts';

export const idSchema = z.int().positive().max(maxId);

export const idInAddressSchema = z.coerce.number<string>().pipe(idSchema);

export const idParamSchema = z.object({ id: idInAddressSchema });
