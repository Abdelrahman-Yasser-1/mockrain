/** The row that takes the focus when one goes: the next one, or the one before it at the end. `null` when none is left. */
export function neighbourOf(keys: readonly string[], gone: string): string | null {
  const at = keys.indexOf(gone);
  return at === -1 ? null : (keys[at + 1] ?? keys[at - 1] ?? null);
}

/** How long the page may need to take away what held the focus. A slow computer needs more than one frame. */
const RESCUE_MS = 1_000;

/** Gives the focus to the first of these ids that is on the page, when what holds the focus goes away. */
export function rescueFocus(...ids: readonly string[]): void {
  const held = document.activeElement;
  const until = performance.now() + RESCUE_MS;
  const look = () => {
    const now = document.activeElement;
    if (now === null || now === document.body) ids.map((id) => document.getElementById(id)).find((element) => element !== null)?.focus();
    // Still on the part that is about to go. Anywhere else, a person or the page moved it, and it stays there.
    else if (now === held && performance.now() < until) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
