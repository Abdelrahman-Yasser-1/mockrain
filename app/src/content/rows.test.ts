import { expect, it } from 'vitest';

import { neighbourOf } from './rows';

it('W6: when a row goes, the next one takes the focus, and at the end the one before it', () => {
  expect(neighbourOf(['a', 'b', 'c'], 'b')).toBe('c');
  expect(neighbourOf(['a', 'b', 'c'], 'c')).toBe('b');
  expect(neighbourOf(['a'], 'a')).toBeNull();
  expect(neighbourOf(['a'], 'x')).toBeNull();
});
