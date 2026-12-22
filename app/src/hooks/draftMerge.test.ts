import { describe, expect, it } from 'vitest';

import { mergeDraft, mergeItems } from './draftMerge';

describe('S8-AC-11: edits over values saved again since', () => {
  it('keeps each edited field and takes every other one as it is saved now', () => {
    const base = { port: '1', cors: { on: true, origins: ['a'], maxAge: '600' }, wrap: null as string | null };
    const edited = { port: '1', cors: { on: true, origins: ['a', 'b'], maxAge: '600' }, wrap: null };
    const saved = { port: '2', cors: { on: true, origins: ['a'], maxAge: '900' }, wrap: 'data' };
    expect(mergeDraft(base, edited, saved)).toEqual({ port: '2', cors: { on: true, origins: ['a', 'b'], maxAge: '900' }, wrap: 'data' });
    expect(mergeDraft(base, base, saved)).toBe(saved);
    expect(mergeDraft(base, edited, base)).toBe(edited);
    expect(mergeDraft({ port: '1' }, { port: '2' }, { port: '3' })).toEqual({ port: '2' });
  });

  const item = (key: string, value = '') => ({ key, value });
  it('merges a list item by item', () => {
    const base = [item('a'), item('b'), item('c')];
    // Edited a and added n; elsewhere b changed, c was removed and d was added.
    expect(mergeItems(base, [item('a', 'mine'), item('b'), item('c'), item('n')], [item('a'), item('b', 'theirs'), item('d')])).toEqual([
      item('a', 'mine'), item('b', 'theirs'), item('d'), item('n'),
    ]);
  });
  it('keeps a removal, unless the other side changed the item', () => {
    const base = [item('a'), item('b')];
    expect(mergeItems(base, [item('a')], base)).toEqual([item('a')]);
    expect(mergeItems(base, [item('a')], [item('a'), item('b', 'theirs')])).toEqual([item('a'), item('b', 'theirs')]);
    expect(mergeItems(base, [item('a'), item('b', 'mine')], [item('a')])).toEqual([item('a'), item('b', 'mine')]);
  });
  it('keeps the order the user chose, else the saved one', () => {
    const base = [item('a'), item('b')];
    expect(mergeItems(base, [item('b'), item('a')], [...base, item('c')]).map((entry) => entry.key)).toEqual(['b', 'a', 'c']);
    expect(mergeItems(base, [item('a', 'x'), item('b')], [item('b'), item('a')]).map((entry) => entry.key)).toEqual(['b', 'a']);
  });
});
