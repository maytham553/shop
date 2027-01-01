import { api } from '../../shared/api.ts';
import { Button } from '../../shared/button.tsx';
import { useLocale } from '../../shared/context.tsx';
import { LanguageField } from '../language-field.tsx';
import { useReload } from '../reload.ts';
import { ErrorNotice, useSaving } from '../saving.tsx';
import { useIsMain } from '../user.ts';

export function Account() {
    const { language, translate } = useLocale();
    const isMain = useIsMain();
    const reload = useReload();
    const saving = useSaving();

    async function signOut(request: () => Promise<unknown>) {
        await request();
        location.assign('/admin/sign-in');
    }

    return (
        <section className="grid gap-5">
            {isMain && <h2>{translate('set.me')}</h2>}
            <LanguageField
                label={translate('set.mylang')}
                value={language}
                onChange={(code) => {
                    void saving.run(async () => {
                        await api.api.me.language.$put({ json: { language: code } });
                        await reload();
                    });
                }}
            />
            <div className="flex flex-wrap gap-2">
                <Button onClick={() => void saving.run(() => signOut(() => api.api['sign-out'].$post()))}>
                    {translate('logout')}
                </Button>
                <Button onClick={() => void saving.run(() => signOut(() => api.api['sign-out'].all.$post()))}>
                    {translate('logout.all')}
                </Button>
            </div>
            <ErrorNotice error={saving.error} />
        </section>
    );
}
