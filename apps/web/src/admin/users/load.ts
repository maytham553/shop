import type { LoaderFunctionArgs } from 'react-router';
import { api } from '../../shared/api.ts';

export type LoadedUsers = Awaited<ReturnType<typeof loadUsers>>;
export type LoadedUser = Awaited<ReturnType<typeof loadUser>>;

export async function loadUsers() {
    return (await api.api.main.users.$get()).json();
}

export async function loadUser({ params }: LoaderFunctionArgs) {
    const response = await api.api.main.users[':id'].$get({ param: { id: params['id'] ?? '' } });
    return (await response.json()).user;
}
