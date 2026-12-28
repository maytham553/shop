import { useLoaderData, useNavigate } from 'react-router';
import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { DateTime } from '../../shared/date-time.tsx';
import { PageMessage } from '../../shared/page-message.tsx';
import { Picture } from '../../shared/picture.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { Row } from '../rows.tsx';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { loadDeletedProducts } from './load.ts';

export function DeletedPage() {
    const translate = useTranslate();
    const navigate = useNavigate();
    const first = useLoaderData<typeof loadDeletedProducts>();
    const restoring = useSaving();

    async function restore(id: number) {
        await api.api.main.products[':id'].restore.$post({ param: { id: String(id) } });
        await navigate('/products');
    }

    return (
        <Page title={translate('items.deleted')} back="/products" narrow>
            <ErrorNotice error={restoring.error} />
            {first.length === 0 ? (
                <PageMessage icon="trash" title={translate('items.deleted.none')} />
            ) : (
                <LongRows first={first} loadAfter={loadDeletedProducts}>
                    {({ id, name, picture, deletedAt, deletedBy }) => (
                        <Row
                            key={id}
                            start={<Picture path={picture} alt="" use="thumb" />}
                            title={<bdi>{name}</bdi>}
                            detail={
                                <span className="text-sm">
                                    <bdi>{deletedBy}</bdi> · {deletedAt && <DateTime at={deletedAt} />}
                                </span>
                            }
                            end={
                                <Button disabled={restoring.busy} onClick={() => void restoring.run(() => restore(id))}>
                                    {translate('restore')}
                                </Button>
                            }
                        />
                    )}
                </LongRows>
            )}
        </Page>
    );
}
