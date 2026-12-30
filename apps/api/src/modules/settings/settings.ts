import type { Shop, ShopSettings, ShopSetup } from '@shop/contracts';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.ts';
import { AppError } from '../../errors.ts';
import { currencyDecimals } from './currencies.ts';
import { shopSettings } from './schema.ts';

const onlyRow = eq(shopSettings.id, 1);

export async function getShop(db: Database): Promise<Shop | null> {
    const [shop] = await db
        .select({
            name: shopSettings.name,
            about: shopSettings.about,
            language: shopSettings.language,
            adminLanguage: shopSettings.adminLanguage,
            currency: shopSettings.currency,
            currencyDecimals: shopSettings.currencyDecimals,
            timeZone: shopSettings.timeZone,
            whatsapp: shopSettings.whatsapp,
            logo: shopSettings.logo,
            accent: shopSettings.accent,
            deliveryFee: shopSettings.deliveryFee,
            invoicePaper: shopSettings.invoicePaper,
        })
        .from(shopSettings)
        .where(onlyRow);
    return shop ?? null;
}

export async function getSettings(db: Database) {
    const [settings] = await db.select().from(shopSettings).where(onlyRow);
    if (!settings) throw new AppError('not_found');
    return settings;
}

export async function getPeriodStarts(db: Database) {
    const startOf = (period: 'day' | 'month' | 'year', moment = sql`now()`) =>
        sql`date_trunc(${period}, ${moment}, ${shopSettings.timeZone})`.mapWith((start: string) => new Date(start));
    const month = startOf('month');
    const lastMonth = startOf('month', sql`${month} - interval '1 day'`);
    const year = startOf('year');
    const lastYear = startOf('year', sql`${year} - interval '1 day'`);
    const [starts] = await db
        .select({ today: startOf('day'), month, lastMonth, year, lastYear })
        .from(shopSettings)
        .where(onlyRow);
    if (!starts) throw new AppError('not_found');
    return starts;
}

export async function setUpShop(db: Database, setup: ShopSetup) {
    const zones = await db.execute(sql`select from pg_timezone_names where name = ${setup.timeZone}`);
    if (zones.rowCount === 0) throw new AppError('invalid_input');

    const added = await db
        .insert(shopSettings)
        .values({ id: 1, ...setup, currencyDecimals: currencyDecimals(setup.currency) })
        .onConflictDoNothing()
        .returning();
    if (added.length === 0) throw new AppError('already_set_up');
}

export async function changeSettings(db: Database, settings: ShopSettings) {
    await db.transaction(async (tx) => {
        const [current] = await tx.select().from(shopSettings).where(onlyRow).for('update');
        if (!current) throw new AppError('not_found');
        const sameCurrency = settings.currency === current.currency;
        if (!sameCurrency && current.currencyLocked) throw new AppError('currency_locked');
        const decimals = sameCurrency ? current.currencyDecimals : currencyDecimals(settings.currency);
        await tx
            .update(shopSettings)
            .set({ ...settings, currencyDecimals: decimals })
            .where(onlyRow);
    });
}

export async function lockCurrency(db: Database, pricedIn: string) {
    const locked = await db
        .update(shopSettings)
        .set({ currencyLocked: true })
        .where(and(onlyRow, eq(shopSettings.currency, pricedIn)))
        .returning();
    if (locked.length === 0) throw new AppError('currency_changed');
}
