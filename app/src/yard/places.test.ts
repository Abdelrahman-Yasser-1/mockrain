import { expect, it } from 'vitest';
import { BAR, canEditSettings, HELP, MORE, NAMES, PLACE_GUIDE } from './places';
import { AREAS, PLACES } from './signalStore';

it('W2, W5: the bar, More and Help hold every place and page once, with a name and a key of its own', () => {
  const all = [...BAR, ...MORE, HELP];
  expect(all.map(({ id }) => id).sort()).toEqual([...PLACES, 'home', ...AREAS].sort());
  expect(new Set(all.map(({ label }) => label)).size).toBe(all.length);
  const keys = all.flatMap((item) => ('key' in item ? [item.key] : []));
  expect(new Set(keys).size).toBe(keys.length);
  expect(all.every(({ id, label }) => NAMES[id] === label)).toBe(true);
});
it('AC-1 lets admins and owners change Settings; viewers and editors see it read-only (T17.D4)', () => {
  expect(canEditSettings('viewer')).toBe(false);
  expect(canEditSettings('editor')).toBe(false);
  expect(canEditSettings('admin')).toBe(true);
  expect(canEditSettings('owner')).toBe(true);
});

it('W4: Help in History opens the page that is about it', () => {
  expect(PLACE_GUIDE.history).toBe('traffic');
});
