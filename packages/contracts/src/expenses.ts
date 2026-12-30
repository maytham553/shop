import { z } from './zod.ts';
import { idInAddressSchema } from './ids.ts';
import { priceSchema } from './prices.ts';
import { textSchema } from './texts.ts';

export const maxExpenseReason = 120;
export const firstExpenseDay = '2000-01-01';

export const newExpenseSchema = z.object({
    code: z.uuid(),
    currency: textSchema,
    amount: priceSchema.positive(),
    reason: textSchema.min(1).max(maxExpenseReason),
    paidOn: z.iso.date().refine((day) => day >= firstExpenseDay),
});

export const expensePageSchema = z.object({ before: idInAddressSchema.optional() });

export type NewExpense = z.infer<typeof newExpenseSchema>;
