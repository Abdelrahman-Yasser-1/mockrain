import { expect, it } from 'vitest';

import { clockTime, dateAndTime } from './clock';

it('W9: a time in the morning is as wide as one at night, in every list', () => {
  expect(clockTime(new Date(2026, 11, 27, 4, 1, 9))).toHaveLength(clockTime(new Date(2026, 11, 27, 22, 41, 59)).length);
  expect(clockTime(new Date(2026, 11, 27, 4, 1, 9))).toMatch(/04.01.09/);
});

it('W9: a date and time leave the seconds out', () => {
  expect(dateAndTime(new Date(2026, 11, 27, 4, 7, 59))).toMatch(/2026.*4.07/);
  expect(dateAndTime(new Date(2026, 11, 27, 4, 7, 59))).not.toContain('59');
});

it('S5: call times use the same 24-hour clock through midnight', () => {
  expect(clockTime(new Date(2026, 11, 27, 23, 45, 50))).toBe('23:45:50');
  expect(clockTime(new Date(2026, 11, 28, 0, 1, 2))).toBe('00:01:02');
});
