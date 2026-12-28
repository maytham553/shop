import type { SignedInUser } from '@shop/contracts';
import { createContext } from 'react';

export const UserContext = createContext<SignedInUser | null>(null);
