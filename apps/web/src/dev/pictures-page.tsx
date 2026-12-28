import { Page } from '../admin/page.tsx';
import { Row, Rows } from '../admin/rows.tsx';
import { useTranslate } from '../shared/context.tsx';
import { Picture } from '../shared/picture.tsx';

const path = 'sample-picture';

export function PicturesPage() {
    const translate = useTranslate();
    const name = translate('item');
    return (
        <Page title={translate('item.pictures')} back="/">
            <Rows>
                <Row start={<Picture path={path} alt={name} use="thumb" />} title={name} />
            </Rows>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-5">
                {[1, 2, 3, 4, 5].map((number) => (
                    <Picture key={number} path={path} alt={name} use="list" />
                ))}
            </div>
            <div className="grid md:grid-cols-2 md:gap-10">
                <Picture path={path} alt={name} use="page" />
            </div>
        </Page>
    );
}
