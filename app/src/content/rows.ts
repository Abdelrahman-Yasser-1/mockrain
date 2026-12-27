/** The row that takes the focus when one goes: the next one, or the one before it at the end. `null` when none is left. */
export function neighbourOf(keys: readonly string[], gone: string): string | null {
  const at = keys.indexOf(gone);
  return at === -1 ? null : (keys[at + 1] ?? keys[at - 1] ?? null);
}

/** Gives the focus to the first of these ids that is on the page, when what held the focus went away. */
export function rescueFocus(...ids: readonly string[]): void {
  requestAnimationFrame(() => {
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    ids.map((id) => document.getElementById(id)).find((element) => element !== null)?.focus();
  });
}
