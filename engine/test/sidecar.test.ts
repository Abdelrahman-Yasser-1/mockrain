import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { packageBin, sidecarFile, smokeEnv } from '../scripts/sidecar.ts';

const engine = resolve(import.meta.dirname, '..');

describe('the engine as one file for each system', () => {
  it('ends in .exe on Windows only, the way the desktop app looks for it', () => {
    expect(sidecarFile('x86_64-pc-windows-msvc')).toBe('mockrain-engine-x86_64-pc-windows-msvc.exe');
    expect(sidecarFile('aarch64-apple-darwin')).toBe('mockrain-engine-aarch64-apple-darwin');
    expect(sidecarFile('x86_64-unknown-linux-gnu')).toBe('mockrain-engine-x86_64-unknown-linux-gnu');
  });

  it('finds the script behind a build tool, because npx does not start from Node on Windows', () => {
    for (const [name, from] of [['tsdown', engine], ['vite', resolve(engine, '../app')]] as const) {
      const file = packageBin(name, from);
      expect(existsSync(file)).toBe(true);
      expect(file).toMatch(/\.m?js$/);
    }
  });

  it('gives the smoke test a home of its own and what Windows needs to start a program', () => {
    const env = smokeEnv('/work', { PATH: '/bin', SystemRoot: 'C:\\Windows', TEMP: 'C:\\Temp', GITHUB_TOKEN: 'secret' });
    expect(env).toEqual({ PATH: '/bin', HOME: '/work', USERPROFILE: '/work', SystemRoot: 'C:\\Windows', TEMP: 'C:\\Temp' });
  });
});
