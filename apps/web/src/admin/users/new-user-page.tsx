import type { Role } from '@shop/contracts';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { TextField } from '../field.tsx';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { RoleField } from './role-field.tsx';

export function NewUserPage() {
    const translate = useTranslate();
    const navigate = useNavigate();
    const saving = useSaving();
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<Role>('sales');

    async function add() {
        await api.api.main.users.$post({ json: { email, role } });
        await navigate('/users');
    }

    return (
        <Page title={translate('user.add')} back="/users" narrow>
            <form
                className="grid gap-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void saving.run(add);
                }}
            >
                <TextField
                    label={translate('user.email')}
                    hint={translate('user.email.hint')}
                    type="email"
                    autoComplete="off"
                    required
                    value={email}
                    onChange={(event) => {
                        setEmail(event.target.value);
                        saving.clear();
                    }}
                />
                <RoleField value={role} onChange={setRole} />
                <ErrorNotice error={saving.error} />
                <ActionBar>
                    <Button type="submit" kind="primary" disabled={saving.busy}>
                        {translate('add')}
                    </Button>
                </ActionBar>
            </form>
        </Page>
    );
}
