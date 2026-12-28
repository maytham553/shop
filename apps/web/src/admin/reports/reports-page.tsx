import { useLoaderData } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { Picture } from '../../shared/picture.tsx';
import { Page } from '../page.tsx';
import { Left } from '../products/left.tsx';
import { Row, Rows } from '../rows.tsx';
import type { loadReport } from './load.ts';
import { ReportRow, ReportTable } from './report-table.tsx';

export function ReportsPage() {
    const translate = useTranslate();
    const { today, month, lastMonth, owed, staff, low } = useLoaderData<typeof loadReport>();
    return (
        <Page title={translate('nav.reports')} narrow>
            <section>
                <ReportTable title={translate('rep.summary')}>
                    <ReportRow
                        name={translate('rep.sales')}
                        today={<Money amount={today.sales} />}
                        month={<Money amount={month.sales} />}
                        lastMonth={<Money amount={lastMonth.sales} />}
                    />
                    <ReportRow
                        name={translate('profit')}
                        today={<Money amount={today.profit} />}
                        month={<Money amount={month.profit} />}
                        lastMonth={<Money amount={lastMonth.profit} />}
                    />
                    <ReportRow
                        name={translate('nav.orders')}
                        today={today.orders}
                        month={month.orders}
                        lastMonth={lastMonth.orders}
                    />
                    <ReportRow
                        name={translate('rep.lost')}
                        today={<Money amount={today.losses} />}
                        month={<Money amount={month.losses} />}
                        lastMonth={<Money amount={lastMonth.losses} />}
                    />
                </ReportTable>
                <p className="mt-3 px-4 text-sm text-muted md:px-6">{translate('rep.nofee')}</p>
            </section>
            <Rows>
                <Row
                    to="/orders?state=delivered"
                    title={translate('settle.owed')}
                    end={<Money amount={owed} className="font-semibold" />}
                    action={<Icon name="go" className="size-5.5 text-muted" />}
                />
            </Rows>
            {staff.length > 0 && (
                <ReportTable title={translate('rep.staff')}>
                    {staff.map((person) => (
                        <ReportRow
                            key={person.id}
                            name={<bdi>{person.name}</bdi>}
                            today={<Money amount={person.today} />}
                            month={<Money amount={person.month} />}
                            lastMonth={<Money amount={person.lastMonth} />}
                        />
                    ))}
                </ReportTable>
            )}
            {low.length > 0 && (
                <section className="grid gap-3">
                    <h2>{translate('rep.low')}</h2>
                    <Rows>
                        {low.map(({ id, productId, name, label, picture, left }) => (
                            <Row
                                key={id}
                                to={`/products/${String(productId)}`}
                                start={<Picture path={picture} alt="" use="thumb" />}
                                title={<bdi>{name}</bdi>}
                                detail={label && <bdi>{label}</bdi>}
                                end={<Left left={left} />}
                            />
                        ))}
                    </Rows>
                </section>
            )}
        </Page>
    );
}
