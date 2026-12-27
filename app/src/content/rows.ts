/** The row that takes the focus when one goes: the next one, or the one before it at the end. `null` when none is left. */
export function neighbourOf(keys: readonly string[], gone: string): string | null {
  const at = keys.indexOf(gone);
  return at === -1 ? null : (keys[at + 1] ?? keys[at - 1] ?? null);
}
