import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

import { checksums, downloads, homebrew, version } from './release';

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

it('gives the Homebrew command of the guide', () => {
  expect(readFileSync('../guide/install.md', 'utf8')).toContain(homebrew);
});
