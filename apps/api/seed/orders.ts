import { goodsPrice, newOrderCode, type OrderState } from '@shop/contracts';
import type { Database } from '../src/db/index.ts';
import { findSaleVariants } from '../src/modules/catalog/sale.ts';
import { changeState, confirmOrder } from '../src/modules/orders/orders.ts';

interface Sample {
    steps?: OrderState[];
    pieces: [product: string, label: string, quantity: number][];
    discount?: number;
    phone?: string;
    place?: string;
    code?: string;
}

const samples: Sample[] = [
    { steps: ['cancelled'], pieces: [['ساعة ذكية', 'وردي · 45', 1]], phone: '07700000005', place: 'الدورة، شارع 60' },
    { pieces: [['شاحن سريع', '', 1]] },
    {
        steps: ['out', 'delivered'],
        pieces: [['سماعة رأس', 'أزرق', 1]],
        phone: '07700000003',
        place: 'المنصور، شارع الأميرات',
    },
    { steps: ['out', 'delivered'], pieces: [['ساعة ذكية', 'فضي · 45', 1]], phone: '07700000001', place: 'زيونة' },
    { steps: ['out'], pieces: [['سماعة رأس', 'أزرق', 2]], phone: '+9647700000002', place: 'المنصور، قرب الساحة' },
    {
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
    for (const { steps = [], pieces, discount = 0, phone, place = '', code = newOrderCode() } of samples) {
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
        for (const [index, state] of steps.entries()) {
            await changeState(db, id, { version: index + 1, state }, { id: userId, role: 'sales' });
        }
    }
}
