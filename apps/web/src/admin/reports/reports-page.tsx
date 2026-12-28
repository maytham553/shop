import { useLoaderData } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import { Money } from '../../shared/money.tsx';
import { Picture } from '../../shared/picture.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { Left } from '../products/left.tsx';
import { Row, Rows } from '../rows.tsx';
import { loadLow, type loadReport } from './load.ts';
import { AmountRow, ReportRow, ReportTable } from './report-table.tsx';

export function ReportsPage() {
    const translate = useTranslate();
    const { today, month, lastMonth, owed, staff, low } = useLoaderData<typeof loadReport>();
    return (
        <Page title={translate('nav.reports')} narrow>
            <section>
                <ReportTable title={translate('rep.summary')}>
                    <AmountRow
                        name={translate('rep.sales')}
                        today={today.sales}
                        month={month.sales}
                        lastMonth={lastMonth.sales}
                    />
                    <AmountRow
                        name={translate('profit')}
                        today={today.profit}
                        month={month.profit}
                        lastMonth={lastMonth.profit}
                    />
                    <ReportRow
                        name={translate('nav.orders')}
                        today={today.orders}
                        month={month.orders}
                        lastMonth={lastMonth.orders}
                    />
                    <AmountRow
                        name={translate('rep.lost')}
                        today={today.losses}
                        month={month.losses}
                        lastMonth={lastMonth.losses}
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
                        <AmountRow
                            key={person.id}
                            name={<bdi>{person.name}</bdi>}
                            today={person.today}
                            month={person.month}
                            lastMonth={person.lastMonth}
                        />
                    ))}
                </ReportTable>
            )}
            {low.count > 0 && (
                <section className="grid gap-3">
                    <h2>
                        {translate('rep.low')} <span className="font-normal text-muted tabular-nums">{low.count}</span>
                    </h2>
                    <LongRows first={low.first} loadAfter={loadLow}>
                        {({ id, productId, name, label, picture, left }) => (
                            <Row
                                key={id}
                                to={`/products/${String(productId)}`}
                                start={<Picture path={picture} alt="" use="thumb" />}
                                title={<bdi>{name}</bdi>}
                                detail={label && <bdi>{label}</bdi>}
                                end={<Left left={left} />}
                            />
                        )}
                    </LongRows>
                </section>
            )}
        </Page>
    );
}
