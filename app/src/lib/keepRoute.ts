type Plain = Record<string, unknown>;
const isPlain = (value: unknown): value is Plain => typeof value === 'object' && value !== null && !Array.isArray(value);
const alike = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The settings that are made of settings, so one part can change alone. A body or a fixed value is taken as a whole. */
const NESTED = new Set(['then', 'request', 'schema', 'faults', 'latency', 'network', 'file']);

/**
 * A saved object with an edit on top (T17.W3c). `before` is what the editor made of the original, and `after` what it
 * makes now: only what differs between the two is an edit. Everything else stays as it is in the file, with its place and
 * its spelling, so a route that is opened and saved is the same route, and a setting without a field is never lost.
 */
export function keepOrder<T extends object>(original: T, before: object, after: object): T {
  const [was, now, saved] = [{ ...before } as Plain, { ...after } as Plain, { ...original } as Plain];
  const out: Plain = { ...saved };
  for (const name of new Set([...Object.keys(was), ...Object.keys(now)])) {
    const [from, to, kept] = [was[name], now[name], saved[name]];
    if (alike(from, to)) continue;
    // Set to `undefined` first and filtered below, because a key that is deleted and set again loses its place.
    out[name] = NESTED.has(name) && isPlain(from) && isPlain(to) && isPlain(kept) ? keepOrder(kept, from, to) : to;
  }
  return Object.fromEntries(Object.entries(out).filter(([, value]) => value !== undefined)) as T;
}
