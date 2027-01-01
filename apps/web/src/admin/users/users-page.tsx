import { Link, useLoaderData } from 'react-router';
import { Badge } from '../../shared/badge.tsx';
import { buttonStyle } from '../../shared/button.tsx';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Page } from '../page.tsx';
import { Row, Rows } from '../rows.tsx';
import type { LoadedUsers } from './load.ts';

export function UsersPage() {
    const translate = useTranslate();
    const { owner, users } = useLoaderData<LoadedUsers>();
    return (
        <Page
            title={translate('nav.users')}
            phoneBack="/more"
            action={
                <Link to="/users/new" className={buttonStyle('primary')}>
                    <Icon name="plus" />
                    {translate('add')}
                </Link>
            }
            narrow
        >
            <Rows>
                <Row
                    title={<bdi>{owner.name ?? owner.email}</bdi>}
                    detail={owner.name && <bdi className="text-sm">{owner.email}</bdi>}
                    end={<span className="text-muted">{translate('role.owner')}</span>}
                />
                {users.map(({ id, name, email, role, isBanned, hasSignedIn }) => (
                    <Row
                        key={id}
                        to={`/users/${String(id)}`}
                        title={<bdi>{name ?? email}</bdi>}
                        detail={name && <bdi className="text-sm">{email}</bdi>}
                        end={
                            <>
                                <span className="text-muted">{translate(`role.${role}`)}</span>
                                {isBanned && <Badge tone="danger">{translate('user.banned')}</Badge>}
                                {!isBanned && !hasSignedIn && <Badge tone="warn">{translate('user.waiting')}</Badge>}
                            </>
                        }
                    />
                ))}
            </Rows>
        </Page>
    );
}
