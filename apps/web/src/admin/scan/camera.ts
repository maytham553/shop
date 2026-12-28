import { watchCodes } from './watch-codes.ts';

export type CameraProblem = 'blocked' | 'missing' | 'busy' | 'insecure' | 'failed';

const problems = new Map<string, CameraProblem>([
    ['NotAllowedError', 'blocked'],
    ['NotFoundError', 'missing'],
    ['NotReadableError', 'busy'],
    ['AbortError', 'busy'],
]);

function problemOf(error: unknown) {
    return (error instanceof DOMException && problems.get(error.name)) || 'failed';
}

interface CameraUse<Found> {
    readonly find: (text: string) => Promise<Found>;
    readonly onFound: (found: Found) => 'continue' | 'finish';
    readonly onProblem: (problem: CameraProblem) => void;
}

export function openCamera<Found>(video: HTMLVideoElement, { find, onFound, onProblem }: CameraUse<Found>) {
    let stream: MediaStream | null = null;
    let closed = false;

    function close() {
        closed = true;
        stream?.getTracks().forEach((track) => {
            track.stop();
        });
        if (video.srcObject === stream) video.srcObject = null;
    }

    function fail(problem: CameraProblem) {
        if (closed) return;
        close();
        onProblem(problem);
    }

    async function start() {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (closed) {
            close();
            return;
        }
        stream.getTracks().forEach((track) => {
            track.addEventListener('ended', () => {
                fail('busy');
            });
        });
        video.srcObject = stream;
        await video.play();
    }

    async function use() {
        const [{ readCode }] = await Promise.all([import('./read-code.ts'), start()]);
        await watchCodes({ read: () => readCode(video), find, onFound, isClosed: () => closed });
        close();
    }

    if ('mediaDevices' in navigator) {
        use().catch((error: unknown) => {
            fail(problemOf(error));
        });
    } else {
        fail(isSecureContext ? 'missing' : 'insecure');
    }
    return close;
}
