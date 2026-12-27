import { describe, expect, it } from 'vitest';

import { FileBody, padSizes } from '../src/files/file-body.ts';

const read = async (body: FileBody, start?: number, end?: number): Promise<Buffer> => {
  const chunks: Buffer[] = [];
  for await (const chunk of body.open(start, end)) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
};

describe('X1-AC-4: a file as a list of small blocks', () => {
  const body = new FileBody([Buffer.from('head'), { block: Buffer.from('abc'), times: 4 }, Buffer.from('tail')]);
  const whole = 'headabcabcabcabctail';

  it('X1-AC-4: knows its length and gives all of it', async () => {
    expect(body.size).toBe(whole.length);
    expect((await read(body)).toString()).toBe(whole);
  });

  it('X1-AC-8: gives any range, also from the middle of a repeated block', async () => {
    for (let start = 0; start < whole.length; start += 1) {
      for (let end = start; end < whole.length; end += 1) expect((await read(body, start, end)).toString()).toBe(whole.slice(start, end + 1));
    }
  });

  it('X1-AC-4: a large file is the same small block again and again, never one large piece', async () => {
    const block = Buffer.alloc(65_536, 1);
    const large = new FileBody([{ block, times: 5_000 }]);
    expect(large.size).toBe(327_680_000);
    let bytes = 0;
    for await (const chunk of large.open()) {
      expect((chunk as Buffer).buffer).toBe(block.buffer);
      bytes += (chunk as Buffer).length;
    }
    expect(bytes).toBe(large.size);
  });

  it('X1-AC-4: joins small blocks, so many tiny ones do not make many tiny writes', async () => {
    let chunks = 0;
    for await (const chunk of new FileBody([{ block: Buffer.from('ab'), times: 100_000 }]).open()) {
      chunks += 1;
      void chunk;
    }
    expect(chunks).toBeLessThan(10);
  });
});

describe('X1-AC-4: filling a file up to an exact length', () => {
  it('X1-AC-4: every length from the smallest part up is reached, with parts inside the limits', () => {
    for (let total = 12; total < 400; total += 1) {
      const { times, large, rest } = padSizes(total, 12, 40);
      expect(times * large + rest.reduce((sum, size) => sum + size, 0), String(total)).toBe(total);
      for (const size of [...(times > 0 ? [large] : []), ...rest]) {
        expect(size, String(total)).toBeGreaterThanOrEqual(12);
        expect(size, String(total)).toBeLessThanOrEqual(40);
      }
    }
  });
});
