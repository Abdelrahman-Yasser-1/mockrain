import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');

it('uses one logo file in the docs site, the app, the package and the brand folder', () => {
  const mark = read('../app/icon.svg');
  for (const copy of ['../../../app/src/assets/brand-mark.svg', '../../../engine/assets/mockrain-mark.svg', '../../../docs/brand/mockrain-mark.svg']) {
    expect(read(copy), copy).toBe(mark);
  }
});
