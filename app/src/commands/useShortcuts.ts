import { useEffect } from 'react';
import { currentPlatform, HELP_COMMANDS, type Command, type Platform, type Shortcut } from './registry';

export function matchesShortcut(
  event: KeyboardEvent,
  shortcut: Shortcut,
  platform: Platform = currentPlatform(),
): boolean {
  // ⌘ alone on macOS, Ctrl alone on Windows and Linux, neither for a key such as F1.
  // Option can change event.key on macOS (Option+B becomes ∫); code retains the physical key.
  const keyMatches =
    event.key.toLowerCase() === shortcut.key.toLowerCase() ||
    (shortcut.key === '/' && event.code === 'Slash') ||
    (shortcut.alt && event.code === `Key${shortcut.key.toUpperCase()}`);
  const [wanted, other] = platform === 'macos' && !shortcut.ctrl ? [event.metaKey, event.ctrlKey] : [event.ctrlKey, event.metaKey];
  const modifier = wanted === !shortcut.plain && !other;
  return (
    modifier &&
    event.shiftKey === Boolean(shortcut.shift) &&
    event.altKey === Boolean(shortcut.alt) &&
    Boolean(keyMatches)
  );
}
export function installShortcuts(
  commands: readonly Command[],
  run: (id: string) => void,
  nativeOwned: ReadonlySet<string> = new Set(),
  platform: Platform = currentPlatform(),
): () => void {
  const handle = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.repeat) return;
    const pressed = (shortcut: Shortcut | undefined) => shortcut !== undefined && matchesShortcut(event, shortcut, platform);
    const command = commands.find((entry) => pressed(entry.shortcut) || pressed(entry.also));
    if (!command) return;
    // Consume native-owned keys without invoking the command twice. The menu holds a command's first key only.
    // Native accelerators still reach the OS menu; preventDefault only cancels web defaults.
    if (nativeOwned.has(command.id) && pressed(command.shortcut)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (
      !HELP_COMMANDS.has(command.id) &&
      document.activeElement?.closest('[role="dialog"], [role="alertdialog"]')
    )
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
    run(command.id);
  };
  document.addEventListener('keydown', handle, true);
  return () => {
    document.removeEventListener('keydown', handle, true);
  };
}
export function useShortcuts(
  commands: readonly Command[],
  run: (id: string) => void,
  nativeOwned?: ReadonlySet<string>,
) {
  useEffect(() => installShortcuts(commands, run, nativeOwned), [commands, run, nativeOwned]);
}
