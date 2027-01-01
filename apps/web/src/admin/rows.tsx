import type { ReactNode } from 'react';
import { Link } from 'react-router';

export const rowsStyle = 'divide-y divide-line rounded-lg bg-paper px-4 py-1 md:px-6';

interface RowsProps {
    readonly children: ReactNode;
}

export function Rows({ children }: RowsProps) {
    return <ul className={rowsStyle}>{children}</ul>;
}

interface RowProps {
    readonly to?: string;
    readonly target?: '_blank';
    readonly before?: ReactNode;
    readonly start?: ReactNode;
    readonly title: ReactNode;
    readonly detail?: ReactNode;
    readonly end?: ReactNode;
    readonly action?: ReactNode;
    readonly onPress?: () => void;
    readonly disabled?: boolean;
}

const rowStyle = 'flex min-h-16 items-center gap-3 py-3';

export function Row({ to, target, before, start, title, detail, end, action, onPress, disabled }: RowProps) {
    const content = (
        <>
            {start}
            <div className="grid min-w-0 flex-1 gap-0.5">
                <div className="font-medium wrap-anywhere group-hover:text-accent">{title}</div>
                {detail && <div className="wrap-anywhere text-muted">{detail}</div>}
            </div>
            {end && <div className="grid flex-none justify-items-end gap-1 text-end">{end}</div>}
            {action}
        </>
    );
    if (to) {
        return (
            <li className="flex items-center">
                {before}
                <Link to={to} target={target} className={`group min-w-0 flex-1 ${rowStyle}`}>
                    {content}
                </Link>
            </li>
        );
    }
    if (onPress) {
        return (
            <li>
                <button
                    type="button"
                    disabled={disabled}
                    onClick={onPress}
                    className={`group w-full text-start disabled:opacity-45 ${rowStyle}`}
                >
                    {content}
                </button>
            </li>
        );
    }
    return (
        <li>
            <div className={rowStyle}>{content}</div>
        </li>
    );
}

const bone = 'h-4 animate-pulse rounded-md bg-fill motion-reduce:animate-none';

export function LoadingRows() {
    return (
        <Rows>
            {Array.from({ length: 6 }, (_, index) => (
                <Row
                    key={index}
                    title={<div className={`${bone} my-1 w-1/3`} />}
                    detail={<div className={`${bone} my-1 w-3/5`} />}
                    end={<div className={`${bone} w-16`} />}
                />
            ))}
        </Rows>
    );
}
