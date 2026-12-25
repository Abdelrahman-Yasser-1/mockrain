type Plain = Record<string, unknown>;
const isPlain = (value: unknown): value is Plain => typeof value === 'object' && value !== null && !Array.isArray(value);
/** The same value by content, whatever the order of an object's names. */
export const same = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => same(item, b[index]));
  if (!isPlain(a) || !isPlain(b)) return false;
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => name in b && same(a[name], b[name]));
};

/**
 * Unsaved edits over values that may have been saved again since (T17.S8). `base` is what the edits started from. A
 * field the user changed keeps the edit; every other field takes the value saved now. A list is one field.
 */
export function mergeDraft<T>(base: T, edited: T, saved: T): T {
  if (same(edited, base)) return saved;
  if (same(saved, base) || !isPlain(base) || !isPlain(edited) || !isPlain(saved)) return edited;
  const merged: Plain = {};
  for (const name of new Set([...Object.keys(saved), ...Object.keys(edited)])) {
    const value = mergeDraft<unknown>((base as Plain)[name], (edited as Plain)[name], (saved as Plain)[name]);
    if (value !== undefined) merged[name] = value;
  }
  return merged as T;
}

/**
 * The same for a list of named items, item by item: one added elsewhere is kept, one removed on either side stays
 * removed unless the other side changed it, and the order is the saved one unless the user moved something.
 */
export function mergeItems<T extends { key: string }>(base: readonly T[], edited: readonly T[], saved: readonly T[]): T[] {
  const find = (list: readonly T[], key: string) => list.find((item) => item.key === key);
  const pick = (key: string): T | null => {
    const [from, mine, theirs] = [find(base, key), find(edited, key), find(saved, key)];
    if (mine !== undefined && theirs !== undefined) return from === undefined ? mine : mergeDraft(from, mine, theirs);
    const left = mine ?? theirs;
    return left === undefined || (from !== undefined && same(from, left)) ? null : left;
  };
  const keys = (list: readonly T[]) => list.map((item) => item.key);
  const kept = keys(edited).filter((key) => find(base, key) !== undefined);
  const moved = !same(kept, keys(base).filter((key) => kept.includes(key)));
  const order = moved ? [...keys(edited), ...keys(saved)] : [...keys(saved), ...keys(edited)];
  return [...new Set(order)].map(pick).filter((item) => item !== null);
}
