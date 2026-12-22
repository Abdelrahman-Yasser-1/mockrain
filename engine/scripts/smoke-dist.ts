// Proves the minified npm build still runs: the CLI boots and prints its usage, and both test-kit modules load
// (CommonJS for Jest's `require`, ESM for Vitest). Run it after `yarn build`.
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const engineDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(engineDir, 'dist');
const node = process.execPath;

const help = execFileSync(node, [join(dist, 'cli.mjs'), '--help'], { encoding: 'utf8' });
if (!help.includes('create <dir>')) throw new Error('The minified CLI did not print its usage.');

execFileSync(node, ['-e', `require(${JSON.stringify(join(dist, 'test.cjs'))})`], { stdio: 'pipe' });
execFileSync(node, ['--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(join(dist, 'test.mjs')).href)})`], { stdio: 'pipe' });

process.stdout.write('dist smoke: the minified CLI boots and the test kit loads.\n');
