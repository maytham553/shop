import { useState } from 'react';
import { Field, inputStyle, TextField } from '../admin/field.tsx';
import { MoneyField } from '../admin/money-field.tsx';
import { Page } from '../admin/page.tsx';
import { ActionBar } from '../shared/action-bar.tsx';
import { Button } from '../shared/button.tsx';
import { Choice } from '../shared/choice.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Money } from '../shared/money.tsx';

export function FieldsPage() {
    const translate = useTranslate();
    const [price, setPrice] = useState<number | null>(85_000);
    const [kind, setKind] = useState<'direct' | 'delivery' | 'none'>('direct');
    return (
        <Page title={translate('item.add')} back="/" narrow>
            <TextField label={translate('item.name')} defaultValue="Smart watch" />
            <TextField label={translate('item.words')} hint={translate('item.words.hint')} />
            <TextField
                label={translate('order.phone')}
                type="tel"
                inputMode="tel"
                error={translate('order.phone.need')}
            />
            <TextField label={translate('item.barcode')} defaultValue="6290000000017" disabled />
            <MoneyField
                label={translate('price')}
                hint={translate('item.price.hint')}
                value={price}
                onChange={setPrice}
            />
            <p>{price === null ? translate('store.none') : <Money amount={price} />}</p>
            <Field label={translate('order.place')} hint={translate('order.place.hint')}>
                {(control) => <textarea dir="auto" rows={3} className={inputStyle} {...control} />}
            </Field>
            <Choice
                label={translate('order.kind')}
                hint={translate('user.role.hint')}
                options={[
                    { value: 'direct', label: translate('order.direct') },
                    { value: 'delivery', label: translate('delivery') },
                    { value: 'none', label: translate('store.out'), disabled: true },
                ]}
                value={kind}
                onChange={setKind}
            />
            <ActionBar>
                <Button kind="primary">{translate('save')}</Button>
            </ActionBar>
        </Page>
    );
}
