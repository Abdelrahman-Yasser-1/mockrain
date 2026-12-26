import { describe, expect, it } from 'vitest';

import { keepOrder } from './keepRoute';

const text = (value: unknown) => JSON.stringify(value);

describe('keepOrder', () => {
  it('returns the original, key for key, when nothing was edited', () => {
    const original = { path: '/a', id: 'a', extra: { b: 1, a: 2 } };
    const shown = { id: 'a', path: '/a', auth: 'none' };
    expect(text(keepOrder(original, shown, shown))).toBe(text(original));
  });

  it('changes an edited key in its place, and adds a new one at the end', () => {
    const original = { path: '/a', id: 'a', summary: 'One' };
    const before = { id: 'a', path: '/a', summary: 'One', auth: 'none' };
    expect(text(keepOrder(original, before, { ...before, path: '/b', auth: 'bearer' }))).toBe(text({ path: '/b', id: 'a', summary: 'One', auth: 'bearer' }));
  });

  it('removes a key that the edit left out', () => {
    const original = { id: 'a', summary: 'One' };
    expect(text(keepOrder(original, { id: 'a', summary: 'One' }, { id: 'a' }))).toBe(text({ id: 'a' }));
    expect(text(keepOrder(original, { id: 'a', summary: 'One' }, { id: 'a', summary: undefined }))).toBe(text({ id: 'a' }));
  });

  it('keeps the order inside an object of which one part changed', () => {
    const original = { then: { after: 1, scenario: 'b' }, status: 500 };
    const before = { status: 500, then: { scenario: 'b', after: 1 } };
    expect(text(keepOrder(original, before, { status: 503, then: { scenario: 'b', after: 2 } }))).toBe(text({ then: { after: 2, scenario: 'b' }, status: 503 }));
  });
});

it('takes a body as it was written, also when only the order of its names changed', () => {
  const original = { id: 'a', body: { x: 1, y: 2 } };
  expect(text(keepOrder(original, original, { id: 'a', body: { y: 2, x: 1 } }))).toBe(text({ id: 'a', body: { y: 2, x: 1 } }));
});
