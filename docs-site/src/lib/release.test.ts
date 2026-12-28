import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { checksums, downloads, homebrew, macInstall, version } from './release';

const kinds = downloads.flatMap((system) => system.kinds);

it('offers one file of the same release for each system and processor', () => {
  expect(downloads.map(({ system }) => system)).toEqual(['macOS', 'Windows', 'Linux']);
  for (const { name, href } of kinds) {
    expect(name).toContain(version);
    expect(href).toBe(`https://github.com/Abdelrahman-Yasser-1/mockrain/releases/download/v${version}/${name}`);
  }
  expect(new Set(kinds.map(({ name }) => name)).size).toBe(5);
  expect(checksums.href).toContain(`/v${version}/`);
});

it('has the notes of that release in the changelog', () => {
  expect(readFileSync('../CHANGELOG.md', 'utf8')).toContain(`## ${version} `);
});

it('gives the commands of the guide', () => {
  const guide = readFileSync('../guide/install.md', 'utf8');
  expect(guide).toContain(homebrew);
  expect(guide).toContain(macInstall);
});

it('installs that release on a Mac, from the files that the page offers', () => {
  const script = readFileSync('public/install.sh', 'utf8');
  expect(script).toContain(`\nVERSION='${version}'\n`);
  expect(script).toContain(`#   ${macInstall}\n`);
  const release = /^RELEASE="(.+)"$/m.exec(script)?.[1]?.replace('$VERSION', version);
  const names = ['aarch64', 'x64'].map((kind) => `${release}/Mockrain_${version}_${kind}.dmg`);
  expect(downloads[0]?.kinds.map(({ href }) => href)).toEqual(names);
  expect(checksums.href).toBe(`${release}/SHA256SUMS.txt`);
  // A shell reads the whole file and runs nothing.
  expect(spawnSync('sh', ['-n', 'public/install.sh']).status).toBe(0);
});
