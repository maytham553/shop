import { z } from './zod.ts';
import { latinDigits } from './digits.ts';
import { goodsPrice } from './goods-price.ts';
import { idInAddressSchema, idSchema } from './ids.ts';
import { orderCodeShape } from './order-code.ts';
import { priceSchema } from './prices.ts';
import { productLimits } from './products.ts';
import { eachVariantOnce, quantitySchema } from './stock.ts';
import { optionalText, textSchema } from './texts.ts';

export const orderLimits = { place: 500, settled: 1000 } as const;

export const orderStates = ['new', 'out', 'delivered', 'paid', 'cancelled'] as const;

function plainPhone(typed: string) {
    return latinDigits(typed)
        .replace(/[\s\p{Cf}().-]/gu, '')
        .replace(/^00/, '+');
}

export const phoneSchema = z
    .string()
    .max(40)
    .transform(plainPhone)
    .pipe(z.string().regex(/^(\+|0*)[1-9]\d{5,14}$/));

export const orderCodeParamSchema = z.object({ code: z.string().regex(orderCodeShape) });

const orderFields = {
    lines: z
        .array(z.object({ variantId: idSchema, quantity: quantitySchema.positive(), price: priceSchema }))
        .min(1)
        .refine(eachVariantOnce),
    price: priceSchema,
};

const deliveryFields = {
    ...orderFields,
    phone: phoneSchema,
    place: optionalText(orderLimits.place),
    deliveryFee: priceSchema,
};

function isWithinGoods({ lines, price }: { lines: { price: number; quantity: number }[]; price: number }) {
    return price <= goodsPrice(lines);
}

export const newOrderSchema = z
    .discriminatedUnion('kind', [
        z.object({ kind: z.literal('direct'), ...orderCodeParamSchema.shape, ...orderFields }),
        z.object({ kind: z.literal('delivery'), ...orderCodeParamSchema.shape, ...deliveryFields }),
    ])
    .refine(isWithinGoods);

export const orderEditSchema = z.object({ version: z.int(), ...deliveryFields }).refine(isWithinGoods);

export const orderStepSchema = z.object({ version: z.int(), state: z.enum(orderStates) });

const seenOrderSchema = z.object({ id: idSchema, version: z.int() });

export const settlementSchema = z.object({
    state: z.enum(['paid', 'delivered']),
    orders: z
        .array(seenOrderSchema)
        .min(1)
        .max(orderLimits.settled)
        .refine((seen) => new Set(seen.map(({ id }) => id)).size === seen.length),
});

export const orderPageSchema = z.object({
    state: z.enum(orderStates),
    before: idInAddressSchema.optional(),
});

export const orderSearchSchema = z.object({
    q: textSchema
        .min(1)
        .max(productLimits.search)
        .transform((typed) => plainPhone(typed.replace('#', ''))),
    before: idInAddressSchema.optional(),
});

export type NewOrder = z.infer<typeof newOrderSchema>;
export type OrderEdit = z.infer<typeof orderEditSchema>;
export type OrderStep = z.infer<typeof orderStepSchema>;
export type SeenOrder = z.infer<typeof seenOrderSchema>;
export type Settlement = z.infer<typeof settlementSchema>;
export type OrderKind = NewOrder['kind'];
export type OrderState = (typeof orderStates)[number];
export type OrderChange = 'created' | 'edited' | 'unpaid' | OrderState;
