const icons = {
    alert: 'M12 4l9 16H3zM12 10v4M12 17v.1',
    back: 'M15 5l-7 7 7 7',
    box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
    camera: 'M4 8h4l2-3h4l2 3h4v11H4zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
    cart: 'M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0M2 3h3l2.6 12h11L21 7H6',
    cash: 'M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M6.5 12h.01M17.5 12h.01',
    chart: 'M5 20v-8M12 20V4M19 20v-5',
    check: 'M5 13l4 4L19 7',
    close: 'M6 6l12 12M18 6L6 18',
    down: 'M6 9l6 6 6-6',
    edit: 'M4 20h4L19 9l-4-4L4 16z',
    gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    go: 'M9 5l7 7-7 7',
    grid: 'M5.5 4h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1-1.5 1.5h-3.5a1.5 1.5 0 0 1-1.5-1.5v-3.5a1.5 1.5 0 0 1 1.5-1.5M5.5 13.5h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1-1.5 1.5h-3.5a1.5 1.5 0 0 1-1.5-1.5v-3.5a1.5 1.5 0 0 1 1.5-1.5M15 4h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1-1.5 1.5h-3.5a1.5 1.5 0 0 1-1.5-1.5v-3.5a1.5 1.5 0 0 1 1.5-1.5M15 13.5h3.5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1-1.5 1.5h-3.5a1.5 1.5 0 0 1-1.5-1.5v-3.5a1.5 1.5 0 0 1 1.5-1.5',
    image: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M10.5 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M4 17l5-4 3 2 4-4 4 4',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5M12 8v.1',
    list: 'M4 7h16M4 12h16M4 17h10',
    lock: 'M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2M8 11V8a4 4 0 0 1 8 0v3',
    minus: 'M5 12h14',
    more: 'M5.5 12a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0M12.5 12a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0M19.5 12a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0',
    offline: 'M4 4l16 16M8.5 15.5a5 5 0 0 1 7 0M5 12a10 10 0 0 1 4-2.3M19 12a10 10 0 0 0-5-2.7M12 19v.1',
    orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    picture: 'M10.5 7.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0M3 18.5l5.5-6 4 4 3-3 5.5 5',
    plus: 'M12 5v14M5 12h14',
    print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
    scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16',
    search: 'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0M20 20l-4-4',
    share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
    shop: 'M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0M10 20v-5h4v5',
    user: 'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M5 20a7 6 0 0 1 14 0',
    users: 'M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M3 20a6 6 0 0 1 12 0M16 5a3.5 3.5 0 0 1 0 6.5M17.5 15a6 6 0 0 1 3.5 5',
};

const directional: IconName[] = ['back', 'cart', 'go', 'undo'];

export type IconName = keyof typeof icons;

interface IconProps {
    readonly name: IconName;
    readonly className?: string;
}

export function Icon({ name, className = 'size-5.5' }: IconProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={`flex-none fill-none stroke-current stroke-2 ${directional.includes(name) ? 'rtl:-scale-x-100' : ''} ${className}`}
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d={icons[name]} />
        </svg>
    );
}
