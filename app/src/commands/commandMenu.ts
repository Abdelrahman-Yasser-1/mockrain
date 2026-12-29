import type { MenuAction, MenuItem } from '../components/ContextMenu';
import { disabledReason, shortcutLabel, type Command, type CommandContext } from './registry';

/** One line of a menu: a command by its id, with a shorter name where the menu already says the rest, or a line. */
export type CommandMenuEntry =
  | (Readonly<{ id: string; label?: string }> & Pick<MenuAction, 'current' | 'detail' | 'icon'>)
  | Readonly<{ id: string; separator: true }>;
/** The window's commands, what decides whether each can run now, and how the window runs one and reports its error. */
export type Menus = Readonly<{ commands: readonly Command[]; context: CommandContext; run: (id: string) => void }>;

/**
 * A menu made of commands, so a button of the window, Quick open, the app's menu and the keys offer the same action
 * with the same reason when it has to wait. An id that is not in the registry leaves no line.
 */
export function commandMenu({ commands, context, run }: Menus, entries: readonly CommandMenuEntry[]): readonly MenuItem[] {
  return entries.flatMap((entry): MenuItem[] => {
    if ('separator' in entry) return [entry];
    const command = commands.find((item) => item.id === entry.id);
    if (command === undefined) return [];
    return [
      {
        id: command.id,
        label: entry.label ?? command.title,
        shortcut: command.shortcut ? shortcutLabel(command.shortcut, context.platform) : command.also && shortcutLabel(command.also, context.platform),
        disabledReason: disabledReason(command, context),
        current: entry.current,
        detail: entry.detail,
        icon: entry.icon,
        onSelect: () => {
          run(command.id);
        },
      },
    ];
  });
}
