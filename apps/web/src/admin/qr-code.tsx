import { generate } from 'lean-qr';
import { toSvgPath } from 'lean-qr/extras/svg';

const quietZone = 4;

interface QrCodeProps {
    readonly text: string;
    readonly className: string;
}

export function QrCode({ text, className }: QrCodeProps) {
    const code = generate(text);
    const side = code.size + quietZone * 2;
    return (
        <svg
            viewBox={`${String(-quietZone)} ${String(-quietZone)} ${String(side)} ${String(side)}`}
            shapeRendering="crispEdges"
            aria-hidden="true"
            className={className}
        >
            <path d={toSvgPath(code)} />
        </svg>
    );
}
