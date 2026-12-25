// Proves that the npm package works before anyone publishes it (T17.N6). It packs the engine from the last commit,
// checks what the package holds, installs it with npm in empty folders, and uses it there as an app would.
// It never publishes, never changes the version and never tags.
// Usage: yarn workspace mockrain check:package [--out <file.tgz>] [--keep]
//   --out   also writes the checked package to this file, which is the one to publish. A relative path starts at the
//           folder of the repository
//   --keep  leaves the temporary folder for a look inside
import { type ChildProcess, execFile, execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';

import { MAX_PACKED, MAX_UNPACKED, megabytes, packageProblems, type PackedFile } from './package-rules.ts';

const run = promisify(execFile);
const engineDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(engineDir, '..');
const { values: args } = parseArgs({ args: process.argv.slice(2).filter((arg) => arg !== '--'), options: { out: { type: 'string' }, keep: { type: 'boolean' } } });
const out = args.out === undefined ? undefined : resolve(root, args.out); // Yarn runs this in engine/, whatever folder it was called from
if (out !== undefined && !existsSync(dirname(out))) throw new Error(`The folder ${dirname(out)} does not exist.`);

const temp = realpathSync(mkdtempSync(join(tmpdir(), 'check-package-')));
const home = join(temp, 'home');
const children: ChildProcess[] = [];
const say = (line: string): void => void process.stdout.write(`${line}\n`);

/**
 * What the commands see of this computer: a home of their own, so they never touch this person's backends or settings, and
 * only these variables, so no token of the shell reaches a package from the registry.
 */
const PASSED_ON = ['PATH', 'Path', 'TMPDIR', 'TEMP', 'TMP', 'LANG', 'LC_ALL', 'SystemRoot', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'http_proxy', 'https_proxy', 'no_proxy', 'NODE_EXTRA_CA_CERTS'];
const env: NodeJS.ProcessEnv = { ...Object.fromEntries(PASSED_ON.flatMap((name) => (process.env[name] === undefined ? [] : [[name, process.env[name]]]))), HOME: home, USERPROFILE: home, CI: '1' };

/** Runs a command to its end. A failure carries what it printed. */
async function command(file: string, argv: string[], cwd: string): Promise<string> {
  try {
    const running = run(file, argv, { cwd, env, maxBuffer: 64 * 1024 * 1024, timeout: 240_000 });
    children.push(running.child);
    return (await running).stdout;
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string };
    throw new Error(`${[file.split('/').at(-1), ...argv].join(' ')} failed.\n${stdout}\n${stderr}`);
  }
}

function expect(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function step(name: string, work: () => Promise<void>): Promise<void> {
  const started = Date.now();
  try {
    await work();
    say(`  ok    ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  } catch (error) {
    say(`  FAIL  ${name}`);
    throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Runs parts beside each other, waits for all of them, and only then reports what failed. */
async function together(...parts: Promise<unknown>[]): Promise<void> {
  const failed = (await Promise.allSettled(parts)).filter((result) => result.status === 'rejected');
  if (failed.length > 0) throw new Error(failed.map((result) => (result.reason instanceof Error ? result.reason.message : String(result.reason))).join('\n\n'));
}

/** Packs what the last commit holds, so a file that is not in git can neither help nor get in. */
function pack(): string {
  const source = join(temp, 'source');
  mkdirSync(source);
  const archive = join(temp, 'source.tar');
  execFileSync('git', ['archive', '--output', archive, 'HEAD'], { cwd: root });
  execFileSync('tar', ['-xf', archive, '-C', source]);
  const changed = execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim();
  if (changed !== '') say('Note: this checks the last commit. Your changes that are not committed are not in it.');
  // The build needs the installed dependencies. It imports no package of the workspace by its name, so nothing else comes along.
  for (const folder of ['', 'engine', 'app']) {
    const modules = join(root, folder, 'node_modules');
    if (existsSync(modules)) symlinkSync(modules, join(source, folder, 'node_modules'));
  }
  cpSync(join(root, '.yarn', 'install-state.gz'), join(source, '.yarn', 'install-state.gz'));
  const tarball = join(temp, 'mockrain.tgz');
  try {
    // Yarn, not npm: only Yarn writes `publishConfig.exports` into the packed package.json.
    execFileSync('yarn', ['pack', '--out', tarball], { cwd: join(source, 'engine'), encoding: 'utf8', stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string };
    throw new Error(`yarn pack failed.\n${stdout}\n${stderr}`);
  }
  return tarball;
}

function unpack(tarball: string): PackedFile[] {
  const target = join(temp, 'unpacked');
  mkdirSync(target);
  execFileSync('tar', ['-xzf', tarball, '-C', target]);
  const base = join(target, 'package');
  return readdirSync(base, { recursive: true, encoding: 'utf8' })
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => statSync(join(base, path)).isFile())
    .sort()
    .map((path) => ({ path, bytes: readFileSync(join(base, path)) }));
}

function checkContents(tarball: string): void {
  const files = unpack(tarball);
  const packedSize = statSync(tarball).size;
  say(`\nFiles in the package (${String(files.length)}):`);
  for (const file of files) say(`  ${String(file.bytes.length).padStart(9)}  ${file.path}`);
  say(`\nPacked size:   ${megabytes(packedSize)} (limit ${megabytes(MAX_PACKED)})`);
  say(`Unpacked size: ${megabytes(files.reduce((sum, file) => sum + file.bytes.length, 0))} (limit ${megabytes(MAX_UNPACKED)})\n`);
  const problems = packageProblems(files, { packedSize, folders: [root, temp], license: readFileSync(join(root, 'LICENSE'), 'utf8') });
  if (problems.length > 0) throw new Error(problems.join('\n'));
}

/** An empty project with these packages from npm. No package may run a script while it is installed: ours needs none. */
async function install(name: string, packages: string[]): Promise<string> {
  const folder = join(temp, name);
  mkdirSync(folder);
  writeFileSync(join(folder, 'package.json'), '{ "name": "check", "private": true }\n');
  await command('npm', ['install', '--save-exact', '--ignore-scripts', '--no-audit', '--no-fund', '--cache', join(homedir(), '.npm'), ...packages], folder);
  return folder;
}

const taken = new Set<number>();
/** A free port from 8600 to 8699. */
async function freePort(): Promise<number> {
  for (let port = 8600; port < 8700; port += 1) {
    if (taken.has(port)) continue;
    taken.add(port);
    const free = await new Promise<boolean>((done) => {
      const server = createServer();
      server.once('error', () => done(false));
      server.listen(port, '127.0.0.1', () => server.close(() => done(true)));
    });
    if (free) return port;
  }
  throw new Error('No port from 8600 to 8699 is free.');
}

/** Starts a command that keeps running, and waits until its output holds `ready`. */
function start(file: string, argv: string[], options: { cwd: string }, ready: RegExp, input?: string): Promise<{ output: string; child: ChildProcess }> {
  return new Promise((done, fail) => {
    const child = spawn(file, argv, { ...options, env, stdio: 'pipe' });
    children.push(child);
    let output = '';
    const timer = setTimeout(() => fail(new Error(`No sign of ${String(ready)} in 30 seconds.\n${output}`)), 30_000);
    const read = (chunk: Buffer): void => {
      output += chunk.toString('utf8');
      if (!ready.test(output)) return;
      clearTimeout(timer);
      done({ output, child });
    };
    child.stdout?.on('data', read);
    child.stderr?.on('data', read);
    child.once('error', fail);
    child.once('exit', (code) => {
      clearTimeout(timer);
      fail(new Error(`It stopped with exit code ${String(code)}.\n${output}`));
    });
    if (input !== undefined) child.stdin?.write(input);
  });
}

/** The commands of the CLI, in a folder that holds nothing but the package and what npm installs with it. */
async function checkCommands(tarball: string): Promise<void> {
  const folder = await install('app', [tarball]);
  const cli = join(folder, 'node_modules', '.bin', 'mockrain');
  await step('mockrain create', async () => {
    await command(cli, ['create', 'shop', '--preset', 'products'], folder);
    expect(existsSync(join(folder, 'shop', 'backend.json')), 'There is no shop/backend.json.');
  });
  await together(
    step('mockrain serve answers a request', async () => {
      const port = await freePort();
      const { child } = await start(cli, ['serve', 'shop', '--http', '--port', String(port), '--no-mcp'], { cwd: folder }, /"event":"ready"/);
      const response = await fetch(`http://127.0.0.1:${String(port)}/products?limit=1`);
      expect(response.status === 200, `GET /products responded ${String(response.status)}.`);
      expect(((await response.json()) as { products?: unknown[] }).products?.length === 1, 'GET /products?limit=1 did not respond with one product.');
      child.kill();
    }),
    step('mockrain web serves the dashboard', async () => {
      const port = await freePort();
      const { child } = await start(cli, ['web', '--no-open', '--admin-port', String(port), '--backends-dir', join(folder, 'backends')], { cwd: folder }, /Login code:/);
      const base = `http://127.0.0.1:${String(port)}`;
      const page = await fetch(`${base}/login`);
      const html = await page.text();
      const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1] ?? '');
      expect(page.status === 200 && files.some((path) => path.endsWith('.js')), 'The page of the dashboard names no script.');
      for (const path of files) expect((await fetch(`${base}${path}`)).status === 200, `The dashboard has no ${path}.`);
      child.kill();
    }),
    step('mockrain types', async () => {
      await command(cli, ['types', 'shop', '--out', 'api.d.ts'], folder);
      expect(/export interface Products\b/.test(readFileSync(join(folder, 'api.d.ts'), 'utf8')), 'The types have no Products.');
    }),
    step('mockrain mcp answers initialize', async () => {
      const hello = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check-package', version: '1.0.0' } } };
      const { child } = await start(cli, ['mcp', 'shop'], { cwd: folder }, /"serverInfo":\{"name":"mockrain"/, `${JSON.stringify(hello)}\n`);
      child.kill();
    }),
  );
}

/** A test file for the kit. Jest needs only the first line of its documentation; Vitest starts and stops the backend itself. */
const kitTest = (setup: string, hooks = ''): string => `${setup}
const backend = setupMockrainBackend({ source: './backend' });
${hooks}
test('answers over HTTP, switches a scenario and sees the request', async () => {
  const response = await fetch(backend.url + '/products?limit=1');
  expect(response.status).toBe(200);
  expect((await response.json()).products).toHaveLength(1);
  backend.expectRequest({ method: 'GET', path: '/products' });
  const row = backend.data.insert('products', { title: 'Pen', price: 2 });
  expect((await fetch(backend.url + '/products/' + row.id)).status).toBe(200);
  backend.reset();
  expect((await fetch(backend.url + '/products/' + row.id)).status).toBe(404);
});
`;

/** What an app imports from the package. Every one has to have a real type: `any` would make the last line fail. */
const TYPES_USE = `import { createBackend, startBackend, type BackendInput, type RunningBackend } from 'mockrain';
import { setupMockrainBackend, type MockrainBackend } from 'mockrain/test';
import type { Products } from './api.js';

export const definition: BackendInput = { name: 'shop' };
export const start: (dir: string) => Promise<RunningBackend> = (dir) => startBackend(dir);
export const kit: MockrainBackend = setupMockrainBackend({ source: './backend' });
export const title = (product: Products): string => product.title;
export { createBackend };
type IsAny<T> = 0 extends 1 & T ? true : false;
export const real: [IsAny<RunningBackend>, IsAny<MockrainBackend>, IsAny<BackendInput>] = [false, false, false];
`;

/** Writes the files of a small project. */
function project(folder: string, files: Record<string, string>): string {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
  return folder;
}

/** The test kit and the types, with the test tools at the versions this repository pins. */
async function checkInProjects(tarball: string): Promise<void> {
  const pins = (JSON.parse(readFileSync(join(engineDir, 'package.json'), 'utf8')) as { devDependencies: Record<string, string> }).devDependencies;
  const folder = await install('projects', [tarball, ...['jest', 'vitest', 'typescript', '@types/node'].map((name) => `${name}@${String(pins[name])}`)]);
  const bin = (name: string): string => join(folder, 'node_modules', '.bin', name);
  await command(bin('mockrain'), ['create', 'backend', '--preset', 'products'], folder);
  const withBackend = (name: string, files: Record<string, string>): string => {
    const target = project(join(folder, name), files);
    cpSync(join(folder, 'backend'), join(target, 'backend'), { recursive: true });
    return target;
  };
  await together(
    step('mockrain/test in Jest', async () => {
      const target = withBackend('with-jest', {
        'package.json': '{ "name": "with-jest", "private": true }',
        'shop.test.js': kitTest("const { setupMockrainBackend } = require('mockrain/test');"),
      });
      await command(bin('jest'), ['--ci', '--watchman=false', `--cacheDirectory=${join(temp, 'jest-cache')}`], target);
    }),
    step('mockrain/test in Vitest', async () => {
      const target = withBackend('with-vitest', {
        'package.json': '{ "name": "with-vitest", "private": true, "type": "module" }',
        'shop.test.js': kitTest("import { afterAll, beforeAll, expect, test } from 'vitest';\nimport { setupMockrainBackend } from 'mockrain/test';", 'beforeAll(() => backend.start());\nafterAll(() => backend.stop());'),
      });
      await command(bin('vitest'), ['run'], target);
    }),
    step('the types with moduleResolution bundler and node16', async () => {
      // `dom`: the types of the MCP SDK name `HeadersInit`. Library files are checked too, so an import that leads nowhere fails.
      const options = (module: string, moduleResolution: string): string => JSON.stringify({ compilerOptions: { target: 'es2023', lib: ['es2023', 'dom'], module, moduleResolution, types: ['node'], strict: true, noEmit: true }, files: moduleResolution === 'node16' ? ['use.ts', 'use-cjs.cts'] : ['use.ts'] });
      const target = project(join(folder, 'types'), {
        'package.json': '{ "name": "types", "private": true, "type": "module" }',
        'use.ts': TYPES_USE,
        'use-cjs.cts': "import kit = require('mockrain/test');\nexport const backend: kit.MockrainBackend = kit.setupMockrainBackend();\n",
        'tsconfig.bundler.json': options('esnext', 'bundler'),
        'tsconfig.node16.json': options('node16', 'node16'),
      });
      await command(bin('mockrain'), ['types', '../backend', '--out', 'api.d.ts'], target);
      await together(...['bundler', 'node16'].map((name) => command(process.execPath, [bin('tsc'), '-p', `tsconfig.${name}.json`], target)));
    }),
  );
}

async function main(): Promise<void> {
  mkdirSync(home);
  say('Packing the last commit...');
  const tarball = pack();
  // Kept from here on, so the file that is written below is the one that was checked, whatever runs in between.
  const checked = readFileSync(tarball);
  checkContents(tarball);
  say('Installing it with npm in empty folders and using it there:');
  await together(checkCommands(tarball), checkInProjects(tarball));
  if (out !== undefined) {
    writeFileSync(out, checked);
    say(`\nWrote ${out}. This is the file to publish.`);
  }
  say('\nThe package works. Nothing was published.');
}

function cleanUp(): void {
  for (const child of children) child.kill();
  if (args.keep === true) say(`Kept ${temp}`);
  else rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    cleanUp();
    process.exit(1);
  });
}
try {
  await main();
} catch (error) {
  process.stderr.write(`\n${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  cleanUp();
}
