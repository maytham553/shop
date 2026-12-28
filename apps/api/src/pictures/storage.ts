export interface Storage {
    url: string;
    upload: (path: string, content: Buffer) => Promise<void>;
}
