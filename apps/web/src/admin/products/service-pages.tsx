import { productLimits } from '@shop/contracts';
import { useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { ActionBar } from '../../shared/action-bar.tsx';
import { api } from '../../shared/api.ts';
import { Badge } from '../../shared/badge.tsx';
import { Button } from '../../shared/button.tsx';
import { useShop, useTranslate } from '../../shared/context.tsx';
import { ConfirmDialog } from '../confirm-dialog.tsx';
import { TextField } from '../field.tsx';
import { Page } from '../page.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import type { loadService } from './load.ts';

interface ServiceFormProps {
    readonly name?: string;
    readonly onSave: (name: string) => Promise<unknown>;
}

function ServiceForm({ name: savedName = '', onSave }: ServiceFormProps) {
    const translate = useTranslate();
    const navigate = useNavigate();
    const saving = useSaving();
    const [name, setName] = useState(savedName);

    async function save() {
        await onSave(name);
        await navigate('/products');
    }

    return (
        <form
            className="grid gap-8"
            onSubmit={(event) => {
                event.preventDefault();
                void saving.run(save);
            }}
        >
            <TextField
                label={translate('service.name')}
                hint={translate('service.name.hint')}
                required
                pattern=".*\S.*"
                maxLength={productLimits.name}
                autoComplete="off"
                value={name}
                onChange={(event) => {
                    setName(event.target.value);
                }}
            />
            <ErrorNotice error={saving.error} />
            <ActionBar>
                <Button type="submit" kind="primary" disabled={saving.busy}>
                    {translate('save')}
                </Button>
            </ActionBar>
        </form>
    );
}

export function AddServicePage() {
    const translate = useTranslate();
    const { currency } = useShop();
    return (
        <Page title={translate('service.add')} back="/products" narrow>
            <ServiceForm onSave={(name) => api.api.main.services.$post({ json: { name, currency } })} />
        </Page>
    );
}

export function ServicePage() {
    const translate = useTranslate();
    const navigate = useNavigate();
    const { id, name } = useLoaderData<typeof loadService>();
    const deleting = useSaving();
    const [confirming, setConfirming] = useState(false);
    const param = { id: String(id) };

    async function remove() {
        await api.api.main.products[':id'].$delete({ param });
        await navigate('/products');
    }

    return (
        <Page title={name} back="/products" action={<Badge>{translate('service')}</Badge>} narrow>
            <ServiceForm
                name={name}
                onSave={(changed) => api.api.main.services[':id'].$put({ param, json: { name: changed } })}
            />
            <div className="grid justify-items-start gap-3">
                <ErrorNotice error={deleting.error} />
                <Button
                    kind="danger"
                    disabled={deleting.busy}
                    onClick={() => {
                        setConfirming(true);
                    }}
                >
                    {translate('service.delete')}
                </Button>
            </div>
            {confirming && (
                <ConfirmDialog
                    title={translate('service.delete.title')}
                    body={translate('service.delete.body')}
                    confirm={translate('service.delete')}
                    onConfirm={() => void deleting.run(remove)}
                    onClose={() => {
                        setConfirming(false);
                    }}
                />
            )}
        </Page>
    );
}
