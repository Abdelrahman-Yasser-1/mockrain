import { describe, expect, it } from 'vitest';

import { planImage } from '../src/files/image-plan.ts';
import { FILES_AT_ONCE, FILES_WAITING_MAX } from '../src/files/limits.ts';
import { FileProblem } from '../src/files/file-problem.ts';
import { FileMaker, type FileOrder } from '../src/files/made-file.ts';
import { Rng } from '../src/import/generate.ts';

const order = (name: string): FileOrder => ({ image: planImage({ format: 'svg', text: name }, new Rng('maker')) });

/** A maker whose files are ready only when the test says so. */
function slowMaker() {
  const started: string[] = [];
  const doors: (() => void)[] = [];
  const maker = new FileMaker(async (wanted) => {
    started.push(('image' in wanted ? wanted.image.text : ''));
    await new Promise<void>((open) => doors.push(open));
    return { size: 1, held: 1 } as never;
  });
  const tick = (): Promise<void> => new Promise((done) => setImmediate(done));
  return { maker, started, doors, tick };
}

describe('X1-AC-6: files are made a few at a time', () => {
  it('X1-AC-6: requests for the same file share one, and the next request takes it from the cache', async () => {
    const { maker, started, doors, tick } = slowMaker();
    const both = Promise.all([maker.file(order('a'), true), maker.file(order('a'), true)]);
    await tick();
    expect(started).toEqual(['a']);
    doors[0]?.();
    const [one, two] = await both;
    expect(one).toBe(two);
    expect(await maker.file(order('a'), true)).toBe(one);
    expect(started).toHaveLength(1);
  });

  it('X1-AC-6: the others wait in line, and one too many gets a 503', async () => {
    const { maker, started, doors, tick } = slowMaker();
    const all = Array.from({ length: FILES_AT_ONCE + FILES_WAITING_MAX }, (_, index) => maker.file(order(String(index)), false));
    await tick();
    expect(started).toHaveLength(FILES_AT_ONCE);
    await expect(maker.file(order('late'), false)).rejects.toMatchObject({ status: 503 } satisfies Partial<FileProblem>);
    for (let index = 0; index < all.length; index += 1) {
      doors[index]?.();
      await all[index];
      await tick();
    }
    expect(started).toHaveLength(all.length);
    const after = maker.file(order('after'), false);
    await tick();
    doors.at(-1)?.();
    await after;
  });

  it('X1-AC-6: a file that nobody waits for any more is not made', async () => {
    const { maker, started, doors, tick } = slowMaker();
    const busy = Array.from({ length: FILES_AT_ONCE }, (_, index) => maker.file(order(`busy ${String(index)}`), false));
    const left = new AbortController();
    const gone = maker.file(order('gone'), false, left.signal);
    const stays = maker.file(order('shared'), false, left.signal);
    const shared = maker.file(order('shared'), false);
    left.abort();
    void gone.catch(() => undefined);
    await tick();
    for (let index = 0; index < FILES_AT_ONCE; index += 1) doors[index]?.();
    await Promise.all(busy);
    await tick();
    expect(started).toContain('shared');
    expect(started).not.toContain('gone');
    doors.at(-1)?.();
    await Promise.all([stays, shared]);
  });
});
