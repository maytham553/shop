import { useLoaderData, useNavigate } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { savedLines } from './draft.ts';
import { editOrder, type EditedOrder } from './load.ts';
import { OrderForm, type FilledOrder } from './order-form.tsx';

export function EditOrderPage() {
    const translate = useTranslate();
    const navigate = useNavigate();
    const { order, variants } = useLoaderData<EditedOrder>();
    const { id, version, lines, kind, discount, deliveryFee } = order;
    const back = `/orders/${String(id)}`;

    async function save(filled: FilledOrder) {
        await editOrder(id, { version, ...filled });
        await navigate(back, { replace: true });
    }

    return (
        <OrderForm
            title={translate('order.n', { n: `#${String(id)}` })}
            back={back}
            start={{
                lines: savedLines(lines, variants),
                kind,
                customer: { phone: order.phone ?? '', place: order.place ?? '' },
                discount,
                deliveryFee,
            }}
            held={lines}
            canChooseKind={false}
            saveText="save"
            onSave={save}
        />
    );
}
