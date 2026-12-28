import { readFile } from 'node:fs/promises';
import { savePicture } from '../src/pictures/pictures.ts';
import { memoryStorage } from './storage.ts';

const file = await readFile(process.argv[2] ?? '');
const storage = memoryStorage();
await Promise.all([1, 2, 3, 4].map((id) => savePicture(storage, `products/${String(id)}`, file)));

const megabytes = Math.round(process.resourceUsage().maxRSS / 1024);
console.info(JSON.stringify({ saved: storage.files.size, megabytes }));
