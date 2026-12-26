import { Fragment } from 'react';

import { shortcutLabel, type Command } from '../commands/registry';
import { SEND_KEY } from '../hooks/sendCommand';

const listShortcuts = [
  ['↑ ↓', 'Move'],
  ['↵', 'Open'],
  ['⇧F10', 'Actions menu'],
  ['⌫', 'Delete (asks first)'],
] as const;

/** Every key of the window, with the names that this computer's system gives them: in Help and in the sheet of ⌘/. */
export function ShortcutList({ commands }: Readonly<{ commands: readonly Command[] }>) {
  const groups = new Map<string, Command[]>();
  for (const command of commands) {
    if (command.shortcut === undefined && command.also === undefined) continue;
    groups.set(command.group, [...(groups.get(command.group) ?? []), command]);
  }
  return (
    <div className="signal-shortcut-groups">
      {[...groups].map(([group, entries]) => (
        <section key={group} aria-label={group}>
          <h3>{group}</h3>
          <dl>
            {entries.map((command) => (
              <Fragment key={command.id}>
                <dt>
                  {[command.shortcut, command.also].filter((shortcut) => shortcut !== undefined)
                    .map((shortcut) => <kbd className="kbd" key={shortcutLabel(shortcut)}>{shortcutLabel(shortcut)}</kbd>)}
                </dt>
                <dd>{command.title}</dd>
              </Fragment>
            ))}
          </dl>
        </section>
      ))}
      <section aria-label="Calls">
        <h3>Calls</h3>
        <dl>
          <dt><kbd className="kbd">{shortcutLabel(SEND_KEY)}</kbd></dt>
          <dd>Send the open route or request</dd>
          <dt><kbd className="kbd">Esc</kbd> then <kbd className="kbd">Tab</kbd></dt>
          <dd>Leave a JSON editor</dd>
        </dl>
      </section>
      <section aria-label="Lists">
        <h3>Lists</h3>
        <dl>
          {listShortcuts.map(([keys, description]) => (
            <Fragment key={keys}>
              <dt><kbd className="kbd">{keys}</kbd></dt>
              <dd>{description}</dd>
            </Fragment>
          ))}
        </dl>
      </section>
    </div>
  );
}
