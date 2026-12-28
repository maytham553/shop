import { useTranslate } from '../../shared/context.tsx';
import { Icon } from '../../shared/icon.tsx';

const buttonStyle = 'grid size-11 place-items-center rounded-md disabled:opacity-35';

interface StepperProps {
    readonly name: string;
    readonly value: number;
    readonly max: number;
    readonly onChange: (value: number) => void;
}

export function Stepper({ name, value, max, onChange }: StepperProps) {
    const translate = useTranslate();
    return (
        <div
            role="group"
            aria-label={name}
            className="inline-flex items-center rounded-md border border-edge bg-paper"
            // Focus stays in the search field, because the Enter of a barcode reader would press the button again.
            onMouseDown={(event) => {
                event.preventDefault();
            }}
        >
            <button
                type="button"
                className={buttonStyle}
                aria-label={translate(value === 1 ? 'remove' : 'qty.less')}
                onClick={() => {
                    onChange(Math.min(value - 1, max));
                }}
            >
                <Icon name={value === 1 ? 'trash' : 'minus'} />
            </button>
            <output className="min-w-8 text-center font-semibold tabular-nums">{value}</output>
            <button
                type="button"
                className={buttonStyle}
                aria-label={translate('qty.more')}
                disabled={value >= max}
                onClick={() => {
                    onChange(value + 1);
                }}
            >
                <Icon name="plus" />
            </button>
        </div>
    );
}
