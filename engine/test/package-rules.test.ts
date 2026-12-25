import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { MAX_PACKED, MAX_UNPACKED, packageProblems, type PackedFile } from '../scripts/package-rules.ts';

const root = resolve(import.meta.dirname, '../..');
const file = (path: string, text = ''): PackedFile => ({ path, bytes: Buffer.from(text) });

const manifest = {
  name: 'mockrain',
  license: 'MIT',
  repository: { type: 'git', url: 'git+https://github.com/owner/repo.git', directory: 'engine' },
  bin: 'dist/cli.mjs',
  files: ['dist'],
  engines: { node: '>=24.3.0' },
  exports: { '.': { types: './dist/index.d.mts', default: './dist/index.mjs' }, './test': { require: { types: './dist/test.d.cts', default: './dist/test.cjs' } }, './logo.svg': './assets/mockrain-mark.svg' },
  dependencies: { ws: '8.23.0' },
};
const good = (change: Record<string, unknown> = {}): PackedFile[] => [
  file('package.json', JSON.stringify({ ...manifest, ...change })),
  file('README.md', '# Mockrain'),
  file('LICENSE', 'MIT License'),
  ...['cli.mjs', 'index.mjs', 'index.d.mts', 'test.mjs', 'test.d.mts', 'test.cjs', 'test.d.cts'].map((name) => file(`dist/${name}`, 'export {};')),
  file('dashboard/index.html', '<!doctype html>'),
  file('dashboard/assets/index-Ab_1.js', '1'),
  file('dashboard/assets/json.worker-Ab-1.js', '1'),
  file('assets/mockrain-mark.svg', '<svg/>'),
  file('schemas/backend.schema.json', '{}'),
];
const problems = (files: PackedFile[], packedSize = 1000): string[] => packageProblems(files, { packedSize, folders: ['/work/checkout'], license: 'MIT License' });

describe('T17.N6 what the npm package may hold', () => {
  it('accepts the files the package uses', () => {
    expect(problems(good())).toEqual([]);
  });

  it('names a file that does not belong, and one that is missing', () => {
    expect(problems([...good(), file('src/engine.ts'), file('dist/cli.mjs.map'), file('test/a.test.ts'), file('dashboard/.env')])).toEqual([
      'src/engine.ts does not belong in the package.',
      'dist/cli.mjs.map does not belong in the package.',
      'test/a.test.ts does not belong in the package.',
      'dashboard/.env does not belong in the package.',
    ]);
    expect(problems(good().filter((entry) => entry.path !== 'LICENSE'))).toEqual(['LICENSE is missing.']);
    expect(problems(good().map((entry) => (entry.path === 'LICENSE' ? file('LICENSE', 'Other') : entry)))).toEqual(['LICENSE is not the one of the repository.']);
  });

  it('names a folder of a computer, a source map and a secret, without printing the secret', () => {
    const secret = `npm_${'a1B2'.repeat(9)}`;
    const found = problems([
      ...good(),
      file('dist/a.mjs', '//# sourceMappingURL=a.mjs.map'),
      file('dist/b.mjs', 'const at = "/work/checkout/engine/src";'),
      file('dist/c.mjs', 'const at = "/Users/someone/code";'),
      file('dist/d.mjs', `const key = "${secret}";`),
      file('dist/e.mjs', `-----BEGIN PRIVATE KEY-----\n${'QUJD'.repeat(12)}`),
    ]);
    expect(found).toEqual([
      'dist/a.mjs points at a source map.',
      'dist/b.mjs holds a folder of the computer that built it.',
      'dist/c.mjs holds a folder of the computer that built it.',
      'dist/d.mjs holds something that looks like an npm token.',
      'dist/e.mjs holds something that looks like a private key.',
    ]);
    expect(found.join()).not.toContain(secret);
  });

  it('checks the fields of package.json, and that bin and exports name packed files', () => {
    expect(problems(good({ exports: { '.': './src/index.ts' } }))).toEqual(['exports names ./src/index.ts, which is not in the package.', 'exports has no "./test".', 'exports has no "./logo.svg".']);
    expect(problems(good({ bin: './cli.js' }))).toEqual(['bin names ./cli.js, which is not in the package.']);
    expect(problems(good({ license: undefined, repository: undefined, engines: {}, files: [] }))).toEqual(['license is missing or not MIT.', 'repository is missing or has no directory "engine".', 'engines has no node.', 'files is missing.']);
    expect(problems(good({ dependencies: { ws: '^8.0.0', local: 'workspace:*' } }))).toEqual(['The dependency ws is not at an exact version (^8.0.0).', 'The dependency local is not at an exact version (workspace:*).']);
  });

  it('fails above the size limits', () => {
    expect(problems(good(), MAX_PACKED + 1)[0]).toMatch(/^The package is .* MB, over the limit of/);
    expect(problems([...good(), { path: 'dist/big.mjs', bytes: Buffer.alloc(MAX_UNPACKED + 1) }])[0]).toMatch(/^The unpacked package is .* MB, over the limit of/);
  });

  it('the package has the license of the repository', () => {
    expect(readFileSync(resolve(root, 'engine/LICENSE'), 'utf8')).toBe(readFileSync(resolve(root, 'LICENSE'), 'utf8'));
  });
});
