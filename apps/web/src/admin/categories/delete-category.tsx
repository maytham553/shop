import { useState } from 'react';
import { useNavigate, useRevalidator } from 'react-router';
import { api, ApiError } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Notice } from '../../shared/notice.tsx';
import { ConfirmDialog } from '../confirm-dialog.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import type { Category } from './tree.ts';

interface DeleteCategoryProps {
    readonly category: Category;
}

export function DeleteCategory({ category: { id, name, inside, products } }: DeleteCategoryProps) {
    const translate = useTranslate();
    const navigate = useNavigate();
    const { revalidate } = useRevalidator();
    const deleting = useSaving();
    const [question, setQuestion] = useState<'first' | 'changed' | null>(null);

    async function remove() {
        try {
            await api.api.main.categories[':id'].$delete({
                param: { id: String(id) },
                query: { products: String(products) },
            });
        } catch (error) {
            if (!(error instanceof ApiError) || error.code !== 'category_changed') throw error;
            await revalidate();
            setQuestion('changed');
            return;
        }
        await navigate('/categories', { replace: true });
    }

    function close() {
        setQuestion(null);
    }

    return (
        <div className="grid gap-3">
            <ErrorNotice error={deleting.error} />
            <Button
                kind="danger"
                disabled={deleting.busy}
                onClick={() => {
                    setQuestion('first');
                }}
            >
                {translate('cat.delete')}
            </Button>
            {question && inside.length > 0 && (
                <ConfirmDialog
                    title={translate('cat.delete.no', { name })}
                    body={translate('cat.delete.no.body', { n: inside.length })}
                    onClose={close}
                />
            )}
            {question && inside.length === 0 && (
                <ConfirmDialog
                    title={translate('cat.delete.title', { name })}
                    notice={question === 'changed' && <Notice tone="warn">{translate('cat.delete.changed')}</Notice>}
                    body={translate(products > 0 ? 'cat.delete.linked' : 'cat.delete.body', { n: products })}
                    confirm={translate(products > 0 ? 'cat.delete.unlink' : 'cat.delete', { n: products })}
                    onConfirm={() => void deleting.run(remove)}
                    onClose={close}
                />
            )}
        </div>
    );
}
