// Opens the packages that `tauri build` made on this computer and checks each one: the engine and the app are inside,
// both are built for this system, the version is the app's, and the engine from the package starts and answers
// (engine/scripts/smoke-sea.ts). In CI the app itself starts too, and must stay open. Then it copies the packages to --out, with their SHA-256 sums.
//
// Usage: node app/scripts/check-installer.mjs --versions [--tag v1.2.3]     only compare the versions
//        node app/scripts/check-installer.mjs [--out <folder>] [--signed]   check the packages
// With --signed, a Mac package must also open without a warning: signed, and checked by Apple.
// On Windows it installs the package into a temporary folder and removes it again, so it runs in CI only there.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, closeSync, cpSync, existsSync, globSync, mkdirSync, mkdtempSync, openSync, readFileSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { binaryKind, checksumLines, installerProblems, signatureProblems, versionProblems } from './installer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const tauri = join(root, 'app/src-tauri');
const bundles = join(tauri, 'target/release/bundle');
const { values } = parseArgs({ options: { versions: { type: 'boolean' }, tag: { type: 'string' }, out: { type: 'string' }, signed: { type: 'boolean' } } });

const brand = JSON.parse(readFileSync(join(root, 'brand.json'), 'utf8'));
const text = (file) => readFileSync(join(root, file), 'utf8');
const say = (line) => process.stdout.write(`${line}\n`);
// Without a pipe there is no output, and then the answer is null.
const run = (program, args, options = {}) => (execFileSync(program, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...options }) ?? '').trim();

/** The system and processor of a program, or null when it is not there. Reads the start only: the engine is large. */
function kindOf(file) {
  if (!existsSync(file)) return null;
  const bytes = Buffer.alloc(4096);
  const handle = openSync(file, 'r');
  const read = readSync(handle, bytes, 0, bytes.length, 0);
  closeSync(handle);
  return binaryKind(bytes.subarray(0, read));
}

/** Whether Apple lets the app run, and with --signed whether a Mac opens the download without a warning. */
function checkSignature(file, app) {
  const programs = { 'the engine': brand.tauri.sidecar, 'the app': brand.packages.app };
  const problems = Object.entries(programs).flatMap(([name, program]) => {
    // codesign writes this to the error output.
    const { stderr } = spawnSync('codesign', ['-dvv', join(app, 'Contents/MacOS', program)], { encoding: 'utf8' });
    return signatureProblems(name, stderr, values.signed === true);
  });
  if (problems.length > 0) throw new Error(`${basename(file)}:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
  if (values.signed !== true) return;
  for (const item of [app, file]) run('xcrun', ['stapler', 'validate', item]);
  run('spctl', ['--assess', '--type', 'execute', app]);
  say(`ok  Apple has checked ${basename(file)}, so a Mac opens it without a warning`);
}

// How each kind of package is opened: the folder its programs are in, the version it says, and how to put things back.
const OPEN = {
  '.dmg': (file, work) => {
    const disk = join(work, 'disk');
    run('hdiutil', ['attach', file, '-nobrowse', '-readonly', '-mountpoint', disk]);
    const app = join(work, `${brand.tauri.productName}.app`);
    try {
      run('ditto', [join(disk, `${brand.tauri.productName}.app`), app]);
    } finally {
      run('hdiutil', ['detach', disk, '-force']);
    }
    // Without a sealed bundle macOS calls a downloaded app damaged and offers no way to open it.
    run('codesign', ['--verify', '--deep', '--strict', app]);
    checkSignature(file, app);
    return { programs: join(app, 'Contents/MacOS'), version: run('plutil', ['-extract', 'CFBundleShortVersionString', 'raw', join(app, 'Contents/Info.plist')]) };
  },
  '.deb': (file, work) => {
    run('dpkg-deb', ['-x', file, work]);
    return { programs: join(work, 'usr/bin'), version: run('dpkg-deb', ['-f', file, 'Version']) };
  },
  '.AppImage': (file, work) => {
    chmodSync(file, 0o755);
    run(file, ['--appimage-extract'], { cwd: work, stdio: 'ignore' });
    // An AppImage keeps its version in its name only.
    // Its own start program, because it sets the paths to the libraries that are inside.
    return { programs: join(work, 'squashfs-root/usr/bin'), start: join(work, 'squashfs-root/AppRun'), version: /_([^_]+)_[^_]+\.AppImage$/.exec(file)?.[1] ?? '' };
  },
  '.exe': (file, work) => {
    if (process.env.CI === undefined) throw new Error('This check installs the app, so on Windows it runs in CI only.');
    const programs = join(work, 'app');
    // NSIS reads /D= last and without quotes.
    execFileSync(file, ['/S', `/D=${programs}`], { stdio: 'inherit', windowsVerbatimArguments: true });
    const version = run('powershell', ['-NoProfile', '-Command', `(Get-Item '${file}').VersionInfo.ProductVersion`]);
    return { programs, version, close: () => run(join(programs, 'uninstall.exe'), ['/S']) };
  },
};
const PACKAGES = { darwin: ['dmg/*.dmg'], win32: ['nsis/*-setup.exe'], linux: ['appimage/*.AppImage', 'deb/*.deb'] };

/**
 * Starts the app and waits for the file it writes when it runs (report.rs). A crash while it starts leaves another
 * file, or ends the process. The window itself is not looked at. Linux needs a screen: `xvfb-run -a`.
 */
async function startApp(program, work) {
  const home = join(work, 'home');
  const { identifier } = JSON.parse(text('app/src-tauri/tauri.conf.json'));
  const places = {
    darwin: { env: { HOME: home }, data: join(home, 'Library/Application Support') },
    linux: { env: { XDG_DATA_HOME: home }, data: home },
    // Windows has no way to give a program another folder, which is one more reason to do this in CI only.
    win32: { env: {}, data: process.env.APPDATA ?? home },
  };
  const { env, data } = places[process.platform];
  mkdirSync(home, { recursive: true });
  const file = (name) => join(data, identifier, name);
  const child = spawn(program, [], { env: { ...process.env, ...env }, stdio: ['ignore', 'inherit', 'inherit'] });
  let ended = null;
  child.on('error', (error) => { ended = error.message; });
  child.on('exit', (code, signal) => { ended ??= `code ${code ?? signal}`; });
  try {
    for (let tries = 0; tries < 120 && ended === null && !existsSync(file('running.json')); tries += 1) await sleep(500);
    if (ended === null && !existsSync(file('running.json'))) throw new Error('The app did not start within a minute.');
    // Time for the window and the tray, which come after that file.
    if (ended === null) await sleep(5000);
    if (existsSync(file('crash.json'))) throw new Error(`The app crashed when it started: ${readFileSync(file('crash.json'), 'utf8')}`);
    if (ended !== null) throw new Error(`The app ended when it started: ${ended}.`);
  } finally {
    if (ended === null && process.platform === 'win32') run('taskkill', ['/PID', String(child.pid), '/T', '/F']);
    else if (ended === null) child.kill('SIGKILL');
  }
}

async function checkPackage(file, version) {
  const work = mkdtempSync(join(tmpdir(), 'installer-'));
  const extension = /\.[^.]+$/.exec(file)?.[0] ?? '';
  const exe = process.platform === 'win32' ? '.exe' : '';
  let opened;
  try {
    opened = OPEN[extension](file, work);
    const sidecar = join(opened.programs, `${brand.tauri.sidecar}${exe}`);
    const app = join(opened.programs, `${brand.packages.app}${exe}`);
    const problems = installerProblems(
      { file: basename(file), version: opened.version, sidecar: kindOf(sidecar), app: kindOf(app) ?? 'nothing: it is missing' },
      { version, kind: `${process.platform}-${process.arch}` },
    );
    if (problems.length > 0) throw new Error(`${basename(file)}:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
    say(`ok  ${basename(file)} holds the app and the engine, version ${version}, for ${process.platform}-${process.arch}`);
    execFileSync(process.execPath, [join(root, 'engine/scripts/smoke-sea.ts'), '--binary', sidecar], { stdio: 'inherit' });
    say(`ok  the engine inside ${basename(file)} starts and answers`);
    if (process.env.CI === undefined) return;
    await startApp(opened.start ?? app, work);
    say(`ok  the app inside ${basename(file)} starts and stays open`);
  } finally {
    opened?.close?.();
    rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  }
}

async function main() {
  const conf = text('app/src-tauri/tauri.conf.json');
  const problems = versionProblems({ conf, cargo: text('app/src-tauri/Cargo.toml'), pkg: text('app/package.json') }, values.tag);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  const { version } = JSON.parse(conf);
  say(`ok  every file says version ${version}${values.tag === undefined ? '' : `, and so does the tag ${values.tag}`}`);
  if (values.versions === true) return;

  const files = PACKAGES[process.platform].flatMap((pattern) => {
    const found = globSync(pattern, { cwd: bundles }).map((file) => join(bundles, file));
    // One of each kind: a file of an earlier build must not be checked in place of the new one.
    if (found.length !== 1) throw new Error(`Expected one ${pattern} in ${bundles}, found ${found.length}.`);
    return found;
  });
  for (const file of files) await checkPackage(file, version);
  if (values.out === undefined) return;
  const out = resolve(values.out);
  mkdirSync(out, { recursive: true });
  for (const file of files) cpSync(file, join(out, basename(file)));
  const sums = checksumLines(files.map((file) => ({ name: basename(file), bytes: readFileSync(file) })));
  writeFileSync(join(out, `SHA256SUMS-${process.platform}-${process.arch}.txt`), sums);
  say(sums.trimEnd());
}

try {
  await main();
} catch (error) {
  process.stderr.write(`FAILED: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
