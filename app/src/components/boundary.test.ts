import { describe, expect, it } from 'vitest';

/**
 * The shared parts take what they show as props (T17.W3a, W3b-AC-3), because Routes and Requests both use them. So no
 * file here may import from a place, from the window, or from the engine's data.
 */
const ALLOWED = ['design', 'editor', 'ui'];
const sources: Record<string, string> = import.meta.glob(['./*.{ts,tsx}', '!./*.test.{ts,tsx}'], { query: '?raw', import: 'default', eager: true });
const outside = (text: string) => [...text.matchAll(/(?:from|import)\s*\(?\s*'\.\.\/([\w-]+)/g)].map((match) => match[1] ?? '');

describe('W3b-AC-3: the shared parts', () => {
  it('import nothing from a place', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(10);
    expect(Object.entries(sources).flatMap(([file, text]) => outside(text).filter((folder) => !ALLOWED.includes(folder)).map((folder) => `${file} imports ${folder}/`))).toEqual([]);
  });
  it('finds an import of a place, static or lazy', () => {
    expect(outside("import { kindOf } from '../mocks/kinds';\nconst x = import('../requests/model');")).toEqual(['mocks', 'requests']);
  });
});
