import { use, useState } from 'react';
import { useLoaderData, useNavigate, useRevalidator } from 'react-router';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Notice } from '../../shared/notice.tsx';
import { ConfirmDialog } from '../confirm-dialog.tsx';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { UserContext } from '../user.ts';
import type { LoadedUser } from './load.ts';
import { RoleField } from './role-field.tsx';

const userApi = api.api.main.users[':id'];

export function UserPage() {
    const user = useLoaderData<LoadedUser>();
    return (
        <Page title={user.name ?? user.email} back="/users" narrow>
            {user.name && (
                <p className="wrap-anywhere text-muted">
                    <bdi>{user.email}</bdi>
                </p>
            )}
            {user.isBanned ? <BannedUser user={user} /> : <ActiveUser user={user} />}
        </Page>
    );
}

interface UserProps {
    readonly user: LoadedUser;
}

function BannedUser({ user }: UserProps) {
    const translate = useTranslate();
    const { revalidate } = useRevalidator();
    const saving = useSaving();

    async function liftBan() {
        await userApi['lift-ban'].$post({ param: { id: String(user.id) } });
        await revalidate();
    }

    return (
        <div className="grid gap-4">
            <Notice tone="danger" icon="lock">
                {translate('user.banned.body')}
            </Notice>
            <ErrorNotice error={saving.error} />
            <Button kind="primary" disabled={saving.busy} onClick={() => void saving.run(liftBan)}>
                {translate('user.unban')}
            </Button>
        </div>
    );
}

function ActiveUser({ user }: UserProps) {
    const translate = useTranslate();
    const me = use(UserContext);
    const navigate = useNavigate();
    const { revalidate } = useRevalidator();
    const saving = useSaving();
    const [role, setRole] = useState(user.role);
    const [confirming, setConfirming] = useState(false);
    const param = { id: String(user.id) };

    async function saveRole() {
        await userApi.role.$put({ param, json: { role } });
        if (user.id === me?.id) location.assign('/admin/');
        else await navigate('/users');
    }

    async function signOut() {
        await userApi['sign-out'].$post({ param });
        await navigate('/users');
    }

    async function ban() {
        await userApi.ban.$post({ param });
        await revalidate();
    }

    return (
        <>
            <form
                className="grid gap-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void saving.run(saveRole);
                }}
            >
                <RoleField value={role} onChange={setRole} />
                <Button type="submit" kind="primary" disabled={saving.busy}>
                    {translate('save')}
                </Button>
            </form>
            <ErrorNotice error={saving.error} />
            <div className="grid gap-3">
                <Button disabled={saving.busy} onClick={() => void saving.run(signOut)}>
                    {translate('user.logout')}
                </Button>
                <Button
                    kind="danger"
                    disabled={saving.busy}
                    onClick={() => {
                        setConfirming(true);
                    }}
                >
                    {translate('user.ban')}
                </Button>
            </div>
            {confirming && (
                <ConfirmDialog
                    title={translate('user.ban.title')}
                    body={translate('user.ban.body')}
                    confirm={translate('user.ban')}
                    onConfirm={() => void saving.run(ban)}
                    onClose={() => {
                        setConfirming(false);
                    }}
                />
            )}
        </>
    );
}
