import type { MenuItem } from '../components/ContextMenu';
import { disabledReason, shortcutLabel, type Command, type CommandContext } from './registry';

/** One line of a menu: a command by its id, with a shorter name where the menu already says the rest, or a line. */
export type CommandMenuEntry = Readonly<{ id: string; label?: string; current?: boolean }> | Readonly<{ id: string; separator: true }>;

/**
 * A menu made of commands, so a button of the window, Quick open, the app's menu and the keys offer the same action
 * with the same reason when it has to wait. An id that is not in the registry leaves no line.
 */
export function commandMenu(commands: readonly Command[], context: CommandContext, run: (id: string) => void, entries: readonly CommandMenuEntry[]): readonly MenuItem[] {
  return entries.flatMap((entry): MenuItem[] => {
    if ('separator' in entry) return [entry];
    const command = commands.find((item) => item.id === entry.id);
    if (command === undefined) return [];
    return [
      {
        id: command.id,
        label: entry.label ?? command.title,
        shortcut: command.shortcut && shortcutLabel(command.shortcut, context.platform),
        disabledReason: disabledReason(command, context),
        current: entry.current,
        onSelect: () => {
          run(command.id);
        },
      },
    ];
  });
}
