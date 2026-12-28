import { useTranslate } from '../../shared/context.tsx';
import { Picture } from '../../shared/picture.tsx';
import { Row, Rows } from '../rows.tsx';
import type { Product } from './load.ts';

function quantityStyle(quantity: number) {
    return `tabular-nums ${quantity > 0 ? 'font-semibold' : 'text-muted'}`;
}

type QuantitiesProps = Readonly<Pick<Product, 'colors' | 'values' | 'variants'>>;

function ColorsByValues({ colors, values, variants }: QuantitiesProps) {
    const translate = useTranslate();
    return (
        <div className="overflow-x-auto rounded-lg bg-paper px-4 py-2 md:px-6">
            <table className="w-full">
                <thead className="text-sm text-muted">
                    <tr>
                        <th scope="col" className="py-2.5 pe-2 text-start font-normal">
                            {translate('product.color')}
                        </th>
                        {values.map(({ id, name }) => (
                            <th key={id} scope="col" className="py-2.5 ps-4 text-end font-normal whitespace-nowrap">
                                <bdi>{name}</bdi>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">
                    {colors.map(({ id, name, picture }) => (
                        <tr key={id}>
                            <th scope="row" className="py-2.5 pe-2 text-start font-normal">
                                <span className="flex items-center gap-3">
                                    <Picture path={picture} alt="" use="thumb" />
                                    <bdi>{name}</bdi>
                                </span>
                            </th>
                            {variants
                                .filter(({ colorId }) => colorId === id)
                                .map((variant) => (
                                    <td key={variant.id} className={`ps-4 text-end ${quantityStyle(variant.quantity)}`}>
                                        {variant.quantity}
                                    </td>
                                ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function Quantities(product: QuantitiesProps) {
    const { colors, values, variants } = product;
    const hasColors = Boolean(colors[0]?.name);
    if (hasColors && values.length > 0) return <ColorsByValues {...product} />;
    if (!hasColors && values.length === 0) return null;
    return (
        <Rows>
            {variants.map(({ id, label, picture, quantity }) => (
                <Row
                    key={id}
                    start={hasColors && <Picture path={picture} alt="" use="thumb" />}
                    title={<bdi>{label}</bdi>}
                    end={<span className={quantityStyle(quantity)}>{quantity}</span>}
                />
            ))}
        </Rows>
    );
}
