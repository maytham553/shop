import type { OrderChange, OrderKind, OrderState, Role } from '@shop/contracts';
import { and, eq, inArray, max, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { getSettings } from '../settings/index.ts';
import { orderHistory, type orders } from './schema.ts';

type Order = typeof orders.$inferSelect;

export interface Step {
    from: OrderState;
    to: OrderState;
    by: Role[];
    only?: OrderKind;
    when?: (db: Database, order: Order) => Promise<boolean>;
    history?: OrderChange;
}

const everyone: Role[] = ['main', 'sales'];

const steps: Step[] = [
    { from: 'new', to: 'out', by: everyone },
    { from: 'out', to: 'delivered', by: everyone },
    { from: 'delivered', to: 'paid', by: ['main'] },
    { from: 'paid', to: 'delivered', by: ['main'], only: 'delivery', history: 'unpaid' },
    { from: 'new', to: 'cancelled', by: everyone },
    { from: 'out', to: 'cancelled', by: everyone },
    { from: 'delivered', to: 'cancelled', by: everyone },
    { from: 'paid', to: 'cancelled', by: everyone, when: isWithinCancelPeriod },
];

export async function openSteps(db: Database, order: Order, role: Role) {
    const open: OrderState[] = [];
    for (const step of steps) {
        if (await isOpen(db, step, order, role)) open.push(step.to);
    }
    return open;
}

export async function checkStep(db: Database, order: Order, to: OrderState, role: Role) {
    const step = findStep(order.state, to, role);
    if (!(await isOpen(db, step, order, role))) throw new AppError('step_refused');
    return step;
}

export function findStep(from: OrderState, to: OrderState, role: Role) {
    const step = steps.find((known) => known.from === from && known.to === to && known.by.includes(role));
    if (!step) throw new AppError('step_refused');
    return step;
}

async function isOpen(db: Database, { from, by, only, when }: Step, order: Order, role: Role) {
    return (
        from === order.state &&
        by.includes(role) &&
        (!only || only === order.kind) &&
        (!when || (await when(db, order)))
    );
}

export function isEditable(order: Order) {
    return order.state === 'new';
}

async function isWithinCancelPeriod(db: Database, order: Order) {
    const { cancelDays } = await getSettings(db);
    const paidAt = max(orderHistory.at);
    // now() is the start of the transaction, which can be before a payment that this one waited for.
    const isOpen = sql<boolean>`${paidAt} + make_interval(hours => ${cancelDays * 24}) > statement_timestamp()`;
    const [period] = await db
        .select({ isOpen })
        .from(orderHistory)
        .where(and(eq(orderHistory.orderNumber, order.id), inArray(orderHistory.kind, ['created', 'paid'])));
    return period?.isOpen === true;
}
