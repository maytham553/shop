import type { OrderState, Role } from '@shop/contracts';
import { and, eq, inArray, max, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { getSettings } from '../settings/index.ts';
import { orderHistory, type orders } from './schema.ts';

type Order = typeof orders.$inferSelect;

interface Step {
    from: OrderState;
    to: OrderState;
    by: Role[];
    when?: (db: Database, order: Order) => Promise<boolean>;
}

const everyone: Role[] = ['main', 'sales'];

const steps: Step[] = [
    { from: 'new', to: 'out', by: everyone },
    { from: 'out', to: 'delivered', by: everyone },
    { from: 'new', to: 'cancelled', by: everyone },
    { from: 'out', to: 'cancelled', by: everyone },
    { from: 'delivered', to: 'cancelled', by: everyone },
    { from: 'paid', to: 'cancelled', by: everyone, when: isWithinCancelPeriod },
];

export async function openSteps(db: Database, order: Order, role: Role) {
    const open: OrderState[] = [];
    for (const { from, to, by, when } of steps) {
        if (from !== order.state || !by.includes(role)) continue;
        if (!when || (await when(db, order))) open.push(to);
    }
    return open;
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
