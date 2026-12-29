import { readFile } from 'node:fs/promises';
import { savePicture } from '../src/pictures/pictures.ts';
import { memoryStorage } from './storage.ts';

const file = await readFile(process.argv[2] ?? '');
const storage = memoryStorage();
await Promise.all([1, 2, 3, 4].map((id) => savePicture(storage, `products/${String(id)}`, file)));

const megabytes = Math.round((await readPeakKilobytes()) / 1024);
console.info(JSON.stringify({ saved: storage.files.size, megabytes }));

// On Linux, maxRSS starts at the size of the process that started this one, here the test runner.
async function readPeakKilobytes() {
    if (process.platform !== 'linux') return process.resourceUsage().maxRSS;
    const status = await readFile('/proc/self/status', 'utf8');
    return Number(/^VmHWM:\s+(\d+) kB$/m.exec(status)?.[1]);
}
