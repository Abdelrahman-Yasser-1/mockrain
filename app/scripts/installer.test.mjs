import assert from 'node:assert/strict';
import { test } from 'node:test';

import { binaryKind, checksumLines, installerProblems, signatureProblems, versionProblems } from './installer.mjs';

/** The first bytes of a program, the way each system writes them. */
function elf(machine) {
  const bytes = Buffer.alloc(64);
  bytes.write('\x7fELF', 0, 'latin1');
  bytes[4] = 2;
  bytes[5] = 1;
  bytes.writeUInt16LE(machine, 18);
  return bytes;
}
function machO(cpu) {
  const bytes = Buffer.alloc(64);
  bytes.writeUInt32LE(0xfeedfacf, 0);
  bytes.writeUInt32LE(cpu, 4);
  return bytes;
}
function pe(machine) {
  const bytes = Buffer.alloc(256);
  bytes.write('MZ', 0, 'latin1');
  bytes.writeUInt32LE(128, 0x3c);
  bytes.write('PE\0\0', 128, 'latin1');
  bytes.writeUInt16LE(machine, 132);
  return bytes;
}

test('K2: a program says for which system and processor it was built', () => {
  assert.equal(binaryKind(elf(0x3e)), 'linux-x64');
  assert.equal(binaryKind(elf(0xb7)), 'linux-arm64');
  assert.equal(binaryKind(machO(0x0100000c)), 'darwin-arm64');
  assert.equal(binaryKind(machO(0x01000007)), 'darwin-x64');
  assert.equal(binaryKind(pe(0x8664)), 'win32-x64');
  assert.equal(binaryKind(pe(0xaa64)), 'win32-arm64');
});

test('K2: anything else is no program', () => {
  for (const bytes of [Buffer.alloc(0), Buffer.from('#!/bin/sh\n'), Buffer.from('MZ'), elf(0x03)]) {
    assert.equal(binaryKind(bytes), 'unknown');
  }
});

const good = { file: 'Mockrain_1.2.0_amd64.deb', version: '1.2.0', sidecar: 'linux-x64', app: 'linux-x64' };
const wanted = { version: '1.2.0', kind: 'linux-x64' };

test('K2: a good package has no problems', () => {
  assert.deepEqual(installerProblems(good, wanted), []);
});

test('K2: another version, processor or a missing engine is a problem', () => {
  assert.match(installerProblems({ ...good, version: '1.1.0' }, wanted).join(), /says version 1\.1\.0.*1\.2\.0/);
  assert.match(installerProblems({ ...good, file: 'Mockrain_1.1.0_amd64.deb' }, wanted).join(), /name.*1\.2\.0/);
  assert.match(installerProblems({ ...good, sidecar: 'linux-arm64' }, wanted).join(), /engine.*linux-arm64.*linux-x64/);
  assert.match(installerProblems({ ...good, sidecar: null }, wanted).join(), /engine is missing/);
  assert.match(installerProblems({ ...good, app: 'unknown' }, wanted).join(), /app.*unknown/);
});

const files = { conf: '{"version":"1.2.0"}', cargo: '[package]\nname = "x"\nversion = "1.2.0"\n\n[dependencies]\ntauri = { version = "=2.0.0" }\n', pkg: '{"version":"1.2.0"}' };

test('K2: a tag must be the version of the app, and every file must say the same', () => {
  assert.deepEqual(versionProblems(files, 'v1.2.0'), []);
  assert.deepEqual(versionProblems(files), []);
  assert.match(versionProblems(files, 'v1.3.0').join(), /tag v1\.3\.0.*1\.2\.0/);
  assert.match(versionProblems({ ...files, cargo: files.cargo.replace('version = "1.2.0"', 'version = "1.1.0"') }).join(), /Cargo\.toml.*1\.1\.0/);
  assert.match(versionProblems({ ...files, pkg: '{"version":"1.1.0"}' }).join(), /package\.json.*1\.1\.0/);
});

test('K2: the sums are written the way sha256sum and shasum read them', () => {
  const lines = checksumLines([{ name: 'b.deb', bytes: Buffer.from('b') }, { name: 'a.dmg', bytes: Buffer.from('a') }]);
  assert.equal(lines, 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb  a.dmg\n3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d  b.deb\n');
});

// What `codesign -dvv` says about a program.
const sealed = 'Identifier=dev.mockrain.app\nCodeDirectory v=20500 size=71 flags=0x10002(adhoc,runtime) hashes=11+7\nSignature=adhoc\nTeamIdentifier=not set\n';
const signed =
  'Identifier=dev.mockrain.app\nCodeDirectory v=20500 size=71 flags=0x10000(runtime) hashes=11+7\nAuthority=Developer ID Application: Someone (AB12CD34EF)\nAuthority=Developer ID Certification Authority\nTimestamp=1 Jan 2027 at 10:00:00\nTeamIdentifier=AB12CD34EF\n';

test('K5: a program that Apple can check is signed by a known maker, with a time, in the strict mode', () => {
  assert.deepEqual(signatureProblems('the engine', signed, true), []);
  assert.match(signatureProblems('the engine', sealed, true).join(), /the engine.*Developer ID/);
  assert.match(signatureProblems('the app', signed.replace('Developer ID Application', 'Apple Development'), true).join(), /Developer ID/);
  assert.match(signatureProblems('the app', signed.replace(/Timestamp=.*\n/, ''), true).join(), /time/);
});

test('K5: a build without an account needs the strict mode too, so a fault in it shows before a release', () => {
  assert.deepEqual(signatureProblems('the engine', sealed, false), []);
  assert.match(signatureProblems('the engine', sealed.replace('adhoc,runtime', 'adhoc'), false).join(), /the engine.*hardened runtime/);
});
