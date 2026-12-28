import { createHash, randomInt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const envFile = `${root}.env`;
const project = `shop-${createHash('sha256').update(root).digest('hex').slice(0, 8)}`;

function isUsed(port: number) {
    return new Promise<boolean>((resolve) => {
        const socket = connect({ port, host: 'localhost' });
        socket.once('connect', () => {
            socket.destroy();
            resolve(true);
        });
        socket.once('error', () => {
            resolve(false);
        });
    });
}

async function findFreePort(from: number): Promise<number> {
    const port = randomInt(from, from + 10_000);
    return (await isUsed(port)) ? findFreePort(from) : port;
}

const env = readFileSync(existsSync(envFile) ? envFile : `${root}.env.example`, 'utf8');
if (!env.split('\n').includes(`COMPOSE_PROJECT_NAME=${project}`)) {
    const databasePort = String(await findFreePort(10_000));
    const webPort = String(await findFreePort(30_000));
    const own = {
        COMPOSE_PROJECT_NAME: project,
        DATABASE_PORT: databasePort,
        DATABASE_URL: `postgres://shop:shop@localhost:${databasePort}/${project}`,
        PORT: String(await findFreePort(20_000)),
        WEB_PORT: webPort,
        SITE_URL: `http://localhost:${webPort}`,
    };
    const kept = env.split('\n').filter((line) => line && !Object.keys(own).includes(line.split('=')[0] ?? ''));
    const added = Object.entries(own).map(([name, value]) => `${name}=${value}`);
    writeFileSync(envFile, `${[...kept, ...added].join('\n')}\n`);
}
