import type { SignedInUser } from '@shop/contracts';
import { createContext, use } from 'react';

export const UserContext = createContext<SignedInUser | null>(null);

export function useIsMain() {
    return use(UserContext)?.role === 'main';
}
