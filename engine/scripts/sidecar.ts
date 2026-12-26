// What the scripts around the single executable share, so they work on macOS, Windows and Linux.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { BRAND } from '../src/brand.ts';

/** The file name Tauri looks for: the sidecar, the target triple, and `.exe` on Windows. */
export const sidecarFile = (triple: string): string => `${BRAND.tauri.sidecar}-${triple}${triple.includes('windows') ? '.exe' : ''}`;

/** The script of a build tool as `from` sees it. Run it with Node: on Windows `npx` is a `.cmd` file, which Node does not start. */
export function packageBin(name: string, from: string): string {
  const manifest = createRequire(join(from, 'package.json')).resolve(`${name}/package.json`);
  const { bin } = JSON.parse(readFileSync(manifest, 'utf8')) as { bin?: string | Record<string, string> };
  const script = typeof bin === 'string' ? bin : bin?.[name];
  if (script === undefined) throw new Error(`${name} has no command to run.`);
  return join(dirname(manifest), script);
}

/** The environment of the smoke test: a home of its own, and nothing else of this computer but what starts a program. */
export function smokeEnv(home: string, from: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const kept = ['SystemRoot', 'TEMP', 'TMP'].flatMap((name) => (from[name] === undefined ? [] : [[name, from[name]] as const]));
  return { PATH: from.PATH ?? '', HOME: home, USERPROFILE: home, ...Object.fromEntries(kept) };
}
