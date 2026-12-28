import type { Storage } from '../src/pictures/storage.ts';

export function memoryStorage() {
    const files = new Map<string, Buffer>();
    const storage: Storage = {
        url: 'https://pictures.example',
        upload: (path, content) => {
            files.set(path, content);
            return Promise.resolve();
        },
        read: (path) => {
            const file = files.get(path);
            return file ? Promise.resolve(file) : Promise.reject(new Error(`${path} was not uploaded`));
        },
    };
    return { ...storage, files };
}
