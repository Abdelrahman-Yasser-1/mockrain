import { afterEach, expect, it, vi } from 'vitest';
import { moveRenamedSettings } from './renamedStorage';

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

const saved = () => Object.fromEntries(Array.from({ length: localStorage.length }, (_, index) => {
  const key = localStorage.key(index) ?? '';
  return [key, localStorage.getItem(key)];
}));

it('moves every old key, with its suffix, and leaves other keys alone', () => {
  localStorage.setItem('mockyard.requests.v1:/work/shop', '{"tabs":[]}');
  localStorage.setItem('mockyard.tips.enabled', 'false');
  localStorage.setItem('mockyard.signal.v2', '{"version":2}');
  localStorage.setItem('studio.theme.v1', 'dark');
  moveRenamedSettings();
  expect(saved()).toEqual({
    'mockrain.requests.v1:/work/shop': '{"tabs":[]}',
    'mockrain.tips.enabled': 'false',
    'mockrain.signal.v2': '{"version":2}',
    'studio.theme.v1': 'dark',
  });
});

it('keeps a value already saved under the new name', () => {
  localStorage.setItem('mockyard.usage', '["old"]');
  localStorage.setItem('mockrain.usage', '["new"]');
  moveRenamedSettings();
  expect(saved()).toEqual({ 'mockrain.usage': '["new"]' });
});

it('keeps the old value when the new one cannot be saved', () => {
  localStorage.setItem('mockyard.usage', '["old"]');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
  expect(() => { moveRenamedSettings(); }).not.toThrow();
  expect(localStorage.getItem('mockyard.usage')).toBe('["old"]');
});
