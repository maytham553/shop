import { goodsPrice, newOrderCode, type OrderState } from '@shop/contracts';
import { eq } from 'drizzle-orm';
import type { Database } from '../src/db/index.ts';
import { findSaleVariants } from '../src/modules/catalog/sale.ts';
import { takeBack } from '../src/modules/inventory/index.ts';
import { confirmOrder } from '../src/modules/orders/orders.ts';
import { orders } from '../src/modules/orders/schema.ts';

interface Sample {
    state: OrderState;
    pieces: [product: string, label: string, quantity: number][];
    discount?: number;
    phone?: string;
    place?: string;
    code?: string;
}

const samples: Sample[] = [
    { state: 'cancelled', pieces: [['ساعة ذكية', 'وردي · 45', 1]], phone: '07700000005', place: 'الدورة، شارع 60' },
    { state: 'paid', pieces: [['شاحن سريع', '', 1]] },
    { state: 'paid', pieces: [['سماعة رأس', 'أزرق', 1]], phone: '07700000003', place: 'المنصور، شارع الأميرات' },
    { state: 'delivered', pieces: [['ساعة ذكية', 'فضي · 45', 1]], phone: '07700000001', place: 'زيونة' },
    { state: 'out', pieces: [['سماعة رأس', 'أزرق', 2]], phone: '+9647700000002', place: 'المنصور، قرب الساحة' },
    {
        state: 'new',
        pieces: [
            ['ساعة ذكية', 'أسود · 41', 1],
            ['سماعة رأس', 'أسود', 1],
        ],
        discount: 5000,
        phone: '07700000001',
        place: 'الكرادة، شارع 62، قرب الصيدلية. الاتصال قبل الوصول.',
        code: 'sampleorder1',
    },
];

export async function addOrders(db: Database, userId: number) {
    for (const { state, pieces, discount = 0, phone, place = '', code = newOrderCode() } of samples) {
        const lines = [];
        for (const [product, label, quantity] of pieces) {
            const variant = (await findSaleVariants(db, product)).find((found) => found.label === label);
            if (!variant) throw new Error(`The sample product ${product} ${label} is missing`);
            lines.push({ variantId: variant.id, quantity, price: variant.price });
        }
        const order = { code, lines, price: goodsPrice(lines) - discount };
        const { id } = await confirmOrder(
            db,
            phone ? { ...order, kind: 'delivery', phone, place, deliveryFee: 6000 } : { ...order, kind: 'direct' },
            userId,
        );
        await db.update(orders).set({ state }).where(eq(orders.id, id));
        if (state === 'cancelled') await takeBack(db, { orderNumber: id, userId, lines });
    }
}
