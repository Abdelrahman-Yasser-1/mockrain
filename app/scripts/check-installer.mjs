// Opens the packages that `tauri build` made on this computer and checks each one: the engine and the app are inside,
// both are built for this system, the version is the app's, and the engine from the package starts and answers
// (engine/scripts/smoke-sea.ts). Then it copies the packages to --out, with their SHA-256 sums.
//
// Usage: node app/scripts/check-installer.mjs --versions [--tag v1.2.3]     only compare the versions
//        node app/scripts/check-installer.mjs [--out <folder>]              check the packages
// On Windows it installs the package into a temporary folder and removes it again, so it runs in CI only there.
import { execFileSync } from 'node:child_process';
import { chmodSync, closeSync, cpSync, existsSync, globSync, mkdirSync, mkdtempSync, openSync, readFileSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { binaryKind, checksumLines, installerProblems, versionProblems } from './installer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const tauri = join(root, 'app/src-tauri');
const bundles = join(tauri, 'target/release/bundle');
const { values } = parseArgs({ options: { versions: { type: 'boolean' }, tag: { type: 'string' }, out: { type: 'string' } } });

const brand = JSON.parse(readFileSync(join(root, 'brand.json'), 'utf8'));
const text = (file) => readFileSync(join(root, file), 'utf8');
const say = (line) => process.stdout.write(`${line}\n`);
const run = (program, args, options = {}) => execFileSync(program, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...options }).trim();

/** The system and processor of a program, or null when it is not there. Reads the start only: the engine is large. */
function kindOf(file) {
  if (!existsSync(file)) return null;
  const bytes = Buffer.alloc(4096);
  const handle = openSync(file, 'r');
  const read = readSync(handle, bytes, 0, bytes.length, 0);
  closeSync(handle);
  return binaryKind(bytes.subarray(0, read));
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
    return { programs: join(work, 'squashfs-root/usr/bin'), version: /_([^_]+)_[^_]+\.AppImage$/.exec(file)?.[1] ?? '' };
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

function checkPackage(file, version) {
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
  } finally {
    opened?.close?.();
    rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  }
}

function main() {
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
  for (const file of files) checkPackage(file, version);
  if (values.out === undefined) return;
  const out = resolve(values.out);
  mkdirSync(out, { recursive: true });
  for (const file of files) cpSync(file, join(out, basename(file)));
  const sums = checksumLines(files.map((file) => ({ name: basename(file), bytes: readFileSync(file) })));
  writeFileSync(join(out, `SHA256SUMS-${process.platform}-${process.arch}.txt`), sums);
  say(sums.trimEnd());
}

try {
  main();
} catch (error) {
  process.stderr.write(`FAILED: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
