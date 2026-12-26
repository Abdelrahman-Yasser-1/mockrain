import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { build } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';

interface Chunk {
  file: string;
  isEntry?: boolean;
  isDynamicEntry?: boolean;
  src?: string;
  imports?: string[];
  dynamicImports?: string[];
}

const out = mkdtempSync(join(tmpdir(), 'lb-manifest-'));
afterAll(() => {
  rmSync(out, { recursive: true, force: true });
});

describe('AC-LP-6 Monaco loads only when an editor opens', () => {
  it('AC-LP-6 keeps Monaco out of the entry chunk: it is a dynamic import, with its workers as their own files', async () => {
    await build({ mode: 'web', logLevel: 'silent', configFile: join(import.meta.dirname, '../../vite.config.ts'), build: { outDir: out, emptyOutDir: true, manifest: true } });
    const manifest = JSON.parse(readFileSync(join(out, '.vite/manifest.json'), 'utf8')) as Record<string, Chunk>;
    const chunks = Object.values(manifest);
    const entry = chunks.find((chunk) => chunk.isEntry === true);
    const monaco = chunks.find((chunk) => chunk.src === 'src/editor/monacoAdapter.ts');
    expect(entry).toBeDefined();
    expect(monaco).toBeDefined();
    /** What a chunk loads with it: the chunks it imports statically, directly or through another. */
    const importsOf = (chunk: Chunk | undefined, found = new Set<string>()): Set<string> => {
      for (const key of chunk?.imports ?? []) {
        if (found.has(key)) continue;
        found.add(key);
        importsOf(manifest[key], found);
      }
      return found;
    };
    // The entry does not import the adapter statically, directly or through the chunks it imports.
    const staticImports = importsOf(entry);
    expect([...staticImports].some((key) => manifest[key]?.src?.includes('monaco'))).toBe(false);
    // Something loads the adapter with a dynamic import: the entry itself, or a place that loads on demand.
    expect(chunks.some((chunk) => chunk.dynamicImports?.some((key) => manifest[key]?.src === 'src/editor/monacoAdapter.ts'))).toBe(true);
    // The entry holds none of Monaco, and neither does a chunk that loads with it. The adapter and the part of Monaco
    // that it shares with the languages of the code editor load later, and are far larger than the entry.
    const sizeOf = (chunk: Chunk | undefined) => statSync(join(out, chunk?.file ?? '')).size;
    const later = [...importsOf(monaco)].filter((key) => !staticImports.has(key) && manifest[key] !== entry);
    expect(sizeOf(monaco) + later.reduce((sum, key) => sum + sizeOf(manifest[key]), 0)).toBeGreaterThan(sizeOf(entry) * 3);
    for (const chunk of [entry, ...[...staticImports].map((key) => manifest[key])])
      expect(readFileSync(join(out, chunk?.file ?? ''), 'utf8')).not.toContain('ICodeEditorService');
    // The npm package takes only plain file names (engine/scripts/package-rules.ts), and Monaco has modules with a dot.
    expect(chunks.map((chunk) => chunk.file).filter((file) => !/^assets\/[\w-]+(\.worker-[\w-]+)?\.\w+$/.test(file))).toEqual([]);
    // Both workers are separate files.
    expect(readdirSync(join(out, 'assets')).filter((name) => /worker.*\.js$/.test(name)).length).toBeGreaterThanOrEqual(2);
  }, 60_000);
});
