const pause = 120;
const outOfView = 1500;

interface Watched<Found> {
    readonly read: () => Promise<string | null>;
    readonly find: (text: string) => Promise<Found>;
    readonly onFound: (found: Found) => 'continue' | 'finish';
    readonly isClosed: () => boolean;
}

export async function watchCodes<Found>({ read, find, onFound, isClosed }: Watched<Found>) {
    const lastSeen = new Map<string, number>();
    let notWatching = 0;
    const watchedTime = () => performance.now() - notWatching;
    while (!isClosed()) {
        const text = await read();
        if (text !== null) {
            const isNew = watchedTime() - (lastSeen.get(text) ?? -Infinity) > outOfView;
            if (isNew) {
                const startedAt = performance.now();
                const found = await find(text);
                notWatching += performance.now() - startedAt;
                if (isClosed() || onFound(found) === 'finish') return;
            }
            lastSeen.set(text, watchedTime());
        }
        await new Promise((resolve) => setTimeout(resolve, pause));
    }
}
