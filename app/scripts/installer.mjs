// What a package must hold, without opening one: check-installer.mjs opens it. Tested by installer.test.mjs.
import { createHash } from 'node:crypto';

const ELF = { 0x3e: 'x64', 0xb7: 'arm64' };
const MACH_O = { 0x01000007: 'x64', 0x0100000c: 'arm64' };
const PE = { 0x8664: 'x64', 0xaa64: 'arm64' };

const named = (system, processor) => (processor === undefined ? 'unknown' : `${system}-${processor}`);

/** `linux-x64`, `darwin-arm64`, `win32-x64`: the system and processor in the first bytes of a program, named as Node does. */
export function binaryKind(bytes) {
  if (bytes.length < 64) return 'unknown';
  if (bytes.toString('latin1', 0, 4) === '\x7fELF') return named('linux', ELF[bytes.readUInt16LE(18)]);
  if (bytes.readUInt32LE(0) === 0xfeedfacf) return named('darwin', MACH_O[bytes.readUInt32LE(4)]);
  if (bytes.toString('latin1', 0, 2) === 'MZ') {
    const header = bytes.readUInt32LE(0x3c);
    if (header + 6 <= bytes.length && bytes.toString('latin1', header, header + 4) === 'PE\0\0') return named('win32', PE[bytes.readUInt16LE(header + 4)]);
  }
  return 'unknown';
}

/** What is wrong with a package: `found` is what was read out of it, `wanted` the version and system of this build. */
export function installerProblems(found, wanted) {
  const problems = [];
  if (!found.file.includes(wanted.version)) problems.push(`the name ${found.file} does not hold the version ${wanted.version}`);
  if (found.version !== wanted.version) problems.push(`the package says version ${found.version}, the app is ${wanted.version}`);
  if (found.sidecar === null) problems.push('the engine is missing');
  else if (found.sidecar !== wanted.kind) problems.push(`the engine is built for ${found.sidecar}, not ${wanted.kind}`);
  if (found.app !== wanted.kind) problems.push(`the app is built for ${found.app}, not ${wanted.kind}`);
  return problems;
}

/**
 * What Apple would refuse in a program of the Mac app: `text` is what `codesign -dvv` says about it. A build without an
 * account (`signed` is false) has a seal only, but it runs in the same strict mode as a signed one.
 */
export function signatureProblems(name, text, signed) {
  const problems = [];
  if (!/^CodeDirectory .*flags=\S*\bruntime\b/m.test(text)) problems.push(`${name} does not use the hardened runtime`);
  if (!signed) return problems;
  if (!/^Authority=Developer ID Application: /m.test(text)) problems.push(`${name} is not signed with a Developer ID Application certificate`);
  if (!/^Timestamp=/m.test(text)) problems.push(`the signature of ${name} has no time from Apple`);
  return problems;
}

/** The version is in three files. They must agree, and a tag must be `v` and that version. */
export function versionProblems({ conf, cargo, pkg }, tag) {
  const version = JSON.parse(conf).version;
  const others = { 'Cargo.toml': /^version = "([^"]+)"/m.exec(cargo)?.[1], 'package.json': JSON.parse(pkg).version };
  const problems = Object.entries(others)
    .filter(([, other]) => other !== version)
    .map(([file, other]) => `${file} says ${other}, tauri.conf.json says ${version}`);
  if (tag !== undefined && tag !== `v${version}`) problems.push(`the tag ${tag} is not the version of the app, ${version}`);
  return problems;
}

/** One `sum  name` line for each file, sorted by name, for `sha256sum -c` and `shasum -a 256 -c`. */
export const checksumLines = (files) =>
  files
    .toSorted((a, b) => (a.name < b.name ? -1 : 1))
    .map(({ name, bytes }) => `${createHash('sha256').update(bytes).digest('hex')}  ${name}\n`)
    .join('');
