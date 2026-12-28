import { AppError } from './errors.ts';

export function createQueue(atOnce: number, longest = Infinity) {
    const waiting: (() => void)[] = [];
    let running = 0;

    return async <Result>(work: () => Promise<Result>) => {
        if (running < atOnce) running += 1;
        else if (waiting.length < longest) await new Promise<void>((resolve) => waiting.push(resolve));
        else throw new AppError('unexpected');
        try {
            return await work();
        } finally {
            const next = waiting.shift();
            if (next) next();
            else running -= 1;
        }
    };
}
