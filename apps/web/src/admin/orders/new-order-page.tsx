import { useState } from 'react';
import { useLoaderData, useLocation, useNavigate } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { Notice } from '../../shared/notice.tsx';
import { confirmOrder } from './load.ts';
import { OrderForm, type FilledOrder } from './order-form.tsx';
import type { loadNewOrder, NewOrderStart } from './start.ts';
import { UsedLink } from './used-link.tsx';

function NewOrderForm({ start }: Readonly<{ start: NewOrderStart }>) {
    const translate = useTranslate();
    const navigate = useNavigate();
    const [code] = useState(start.code);
    const { link, lines, deliveryFee } = start;

    async function save(order: FilledOrder) {
        const { id, repeated } = await confirmOrder({ code, ...order });
        await navigate(`/orders/${String(id)}`, { replace: true, state: { repeated } });
    }

    return (
        <OrderForm
            title={translate('order.new')}
            back="/orders"
            start={{
                lines,
                kind: link === 'none' ? 'direct' : 'delivery',
                customer: { phone: '', place: '' },
                discount: 0,
                deliveryFee,
            }}
            canChooseKind={link === 'none'}
            saveText="order.confirm"
            notice={
                <>
                    {link === 'short' && <Notice tone="warn">{translate('order.link.out')}</Notice>}
                    {link === 'broken' && <Notice tone="danger">{translate('order.link.broken')}</Notice>}
                </>
            }
            onSave={save}
        />
    );
}

export function NewOrderPage() {
    const start = useLoaderData<typeof loadNewOrder>();
    const { key } = useLocation();
    return start.link === 'used' ? <UsedLink order={start.order} /> : <NewOrderForm key={key} start={start} />;
}
