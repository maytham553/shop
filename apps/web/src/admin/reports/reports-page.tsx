import { useLoaderData } from 'react-router';
import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';
import type { TextKey } from '../../shared/locale.ts';
import { Money } from '../../shared/money.tsx';
import { Picture } from '../../shared/picture.tsx';
import { LongRows } from '../long-rows.tsx';
import { Page } from '../page.tsx';
import { Left } from '../products/left.tsx';
import { Row, Rows } from '../rows.tsx';
import { loadLow, type loadReport } from './load.ts';
import { ReportRow, ReportTable } from './report-table.tsx';

const months = ['rep.today', 'rep.month', 'rep.last'] as const;

type Period = Awaited<ReturnType<typeof loadReport>>['today'];

interface SumsProps {
    readonly title: string;
    readonly columns: readonly TextKey[];
    readonly periods: readonly Period[];
}

function Sums({ title, columns, periods }: SumsProps) {
    const translate = useTranslate();
    const valuesOf = (key: keyof Period) => periods.map((period) => period[key]);
    return (
        <ReportTable title={title} columns={columns}>
            <ReportRow name={translate('rep.sales')} values={valuesOf('sales')} />
            <ReportRow name={translate('nav.orders')} values={valuesOf('orders')} money={false} />
            <ReportRow name={translate('rep.profit')} values={valuesOf('profit')} />
            <ReportRow name={translate('rep.lost')} values={valuesOf('losses')} />
            <ReportRow name={translate('exp')} values={valuesOf('expenses')} />
            <ReportRow name={translate('rep.net')} values={valuesOf('net')} result />
        </ReportTable>
    );
}

export function ReportsPage() {
    const translate = useTranslate();
    const { today, month, lastMonth, year, lastYear, owed, staff, low } = useLoaderData<typeof loadReport>();
    return (
        <Page title={translate('nav.reports')} narrow>
            <section>
                <Sums title={translate('rep.summary')} columns={months} periods={[today, month, lastMonth]} />
                <p className="mt-3 px-4 text-sm text-muted md:px-6">{translate('rep.nofee')}</p>
            </section>
            <Rows>
                <Row
                    to="/expenses"
                    title={translate('exp')}
                    action={<Icon name="go" className="size-5.5 text-muted" />}
                />
                <Row
                    to="/orders?state=delivered"
                    title={translate('settle.owed')}
                    end={<Money amount={owed} className="font-semibold" />}
                    action={<Icon name="go" className="size-5.5 text-muted" />}
                />
            </Rows>
            <Sums title={translate('rep.years')} columns={['rep.year', 'rep.year.last']} periods={[year, lastYear]} />
            {staff.length > 0 && (
                <ReportTable title={translate('rep.staff')} columns={months}>
                    {staff.map((person) => (
                        <ReportRow
                            key={person.id}
                            name={<bdi>{person.name}</bdi>}
                            values={[person.today, person.month, person.lastMonth]}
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
