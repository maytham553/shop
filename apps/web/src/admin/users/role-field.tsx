import type { Role } from '@shop/contracts';
import { Choice } from '../../shared/choice.tsx';
import { useTranslate } from '../../shared/context.tsx';

interface RoleFieldProps {
    readonly value: Role;
    readonly onChange: (role: Role) => void;
}

export function RoleField({ value, onChange }: RoleFieldProps) {
    const translate = useTranslate();
    return (
        <Choice
            label={translate('user.role')}
            hint={translate('user.role.hint')}
            options={[
                { value: 'sales', label: translate('role.sales') },
                { value: 'main', label: translate('role.main') },
            ]}
            value={value}
            onChange={onChange}
        />
    );
}
