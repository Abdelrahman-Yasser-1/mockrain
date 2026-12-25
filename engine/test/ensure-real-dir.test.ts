import * as fs from 'node:fs';
import { join } from 'node:path';

import { expect, it, vi } from 'vitest';

import { ensureRealDir } from '../src/folder.ts';

import { tempDir } from './helpers.ts';

// Another process makes the path between the look and the `mkdir`: the look finds nothing, and then it is there.
vi.mock('node:fs', async (original) => {
  const real = await original<typeof fs>();
  return { ...real, lstatSync: vi.fn(real.lstatSync) };
});
const missedOnce = (): void => {
  vi.mocked(fs.lstatSync).mockImplementationOnce(() => {
    throw new Error('ENOENT');
  });
};

it('uses a folder that another process made at the same moment', () => {
  const path = join(tempDir(), 'media');
  fs.mkdirSync(path);
  missedOnce();
  expect(() => { ensureRealDir(path, '.data/media', true); }).not.toThrow();
});

it('still refuses a link that appears at the same moment', () => {
  const path = join(tempDir(), 'media');
  fs.symlinkSync(tempDir(), path);
  missedOnce();
  expect(() => { ensureRealDir(path, '.data/media', true); }).toThrow(/symbolic link/);
});
