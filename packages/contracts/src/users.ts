import { z } from 'zod';

const roleSchema = z.enum(['main', 'sales']);

export const userIdSchema = z.object({ id: z.coerce.number<string>().pipe(z.int32().positive()) });

export const userRoleSchema = z.object({ role: roleSchema });

export const newUserSchema = userRoleSchema.extend({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
});

export type Role = z.infer<typeof roleSchema>;
export type NewUser = z.infer<typeof newUserSchema>;

export interface SignedInUser {
    id: number;
    email: string;
    name: string | null;
    role: Role;
    isOwner: boolean;
    language: string | null;
}
