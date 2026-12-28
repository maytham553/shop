export type Role = 'main' | 'sales';

export interface SignedInUser {
    id: number;
    email: string;
    name: string | null;
    role: Role;
    isOwner: boolean;
    language: string | null;
}
