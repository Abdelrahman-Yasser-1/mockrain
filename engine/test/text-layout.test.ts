import { describe, expect, it } from 'vitest';

import { layoutText } from '../src/files/text-layout.ts';

const lettersIn = (width: number, height: number, text: string): string | undefined => layoutText(text, width, height, 0.1)?.lines.map((line) => line.letters.join('')).join('|');

describe('X1-AC-6: text that has little room', () => {
  it.each([[1, 8000], [16, 2000], [100, 8000]])('X1-AC-6: 500 letters without a space in %s by %s pixels do not hold up other requests', (width, height) => {
    lettersIn(200, 200, 'warm up');
    const from = performance.now();
    layoutText('a'.repeat(500), width, height, 0.1);
    expect(performance.now() - from).toBeLessThan(60);
  });

  it('X1-AC-2: an image that is narrower than a letter has no words', () => {
    expect(lettersIn(1, 8000, 'abc')).toBeUndefined();
    expect(lettersIn(5, 8000, 'abc')).toBeUndefined();
  });

  it('X1-AC-2: a word that is too long goes on in the next line, and no letter is lost', () => {
    const lines = lettersIn(40, 400, 'abcdefghijklmnopqrstuvwxyz');
    expect(lines).toContain('|');
    expect(lines?.replaceAll('|', '')).toBe('abcdefghijklmnopqrstuvwxyz');
  });

  it('X1-AC-2: lines break at spaces when the words fit, and what does not fit ends in a sign', () => {
    expect(lettersIn(200, 200, 'one two three four')).not.toMatch(/\w\|\w*[^ \w|]/);
    expect(lettersIn(60, 20, 'one two three four five six')).toMatch(/…$/);
    for (const line of layoutText('some words that need several lines', 120, 90, 0.1)?.lines ?? []) {
      expect(line.x).toBeGreaterThanOrEqual(0);
      expect(line.x + line.width).toBeLessThanOrEqual(120);
    }
  });
});
