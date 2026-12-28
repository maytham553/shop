import { spawn } from 'node:child_process';

const checks = {
    format: 'prettier --check . --log-level warn',
    types: 'tsc -p .',
    'web types': 'tsc -p apps/web',
    lint: 'eslint . --max-warnings 0',
    boundaries: 'depcruise apps packages --output-type err-long',
    unused: 'knip --max-issues 0',
    copies: 'jscpd apps packages scripts',
    languages: 'node scripts/check-locales.ts',
    secrets: 'secretlint "**/*"',
    build: 'pnpm build',
    tests: 'vitest run',
};

function run(name: string, command: string) {
    const startedAt = performance.now();
    return new Promise<boolean>((resolve) => {
        let output = '';
        const child = spawn(`pnpm exec ${command}`, { shell: true });
        const collect = (chunk: Buffer) => {
            output += chunk.toString();
        };
        child.stdout.on('data', collect);
        child.stderr.on('data', collect);
        child.on('close', (code) => {
            const passed = code === 0;
            const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
            console.info(`${passed ? '✓' : '✗'} ${name} (${seconds}s)`);
            if (!passed) console.info(output.trimEnd());
            resolve(passed);
        });
    });
}

const results = await Promise.all(Object.entries(checks).map(([name, command]) => run(name, command)));
if (results.includes(false)) process.exitCode = 1;
