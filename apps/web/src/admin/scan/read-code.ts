import { prepareZXingModule, purgeZXingModule, readBarcodes, type ReaderOptions } from 'zxing-wasm/reader';

const wasmAddress = new URL('zxing-wasm/reader/zxing_reader.wasm', import.meta.url).href;

const options: ReaderOptions = {
    formats: ['QRCode', 'EAN13', 'EAN8', 'UPCA', 'Code128'],
    maxNumberOfSymbols: 1,
    textMode: 'Plain',
};

// Without this the library takes its file from another server.
function prepare() {
    prepareZXingModule({ overrides: { locateFile: () => wasmAddress } });
}

prepare();

const shape = 4 / 3;
const readPart = 0.75;

const canvas = document.createElement('canvas');
const context = canvas.getContext('2d', { willReadFrequently: true });

export async function readCode(video: HTMLVideoElement) {
    const { videoWidth: width, videoHeight: height } = video;
    const shownHeight = Math.min(height, width / shape);
    const side = Math.round(shownHeight * readPart);
    if (!context || side === 0) return null;
    canvas.width = side;
    canvas.height = side;
    context.drawImage(video, (width - side) / 2, (height - side) / 2, side, side, 0, 0, side, side);
    try {
        const [code] = await readBarcodes(context.getImageData(0, 0, side, side), options);
        return code?.text ?? null;
    } catch (error) {
        // The library remembers that its file did not load, so trying again would never work.
        purgeZXingModule();
        prepare();
        throw error;
    }
}
