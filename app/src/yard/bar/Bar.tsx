import { Fragment, type KeyboardEvent } from 'react';

import { commandMenu } from '../../commands/commandMenu';
import { goId, shortcutLabel, type Command, type CommandContext } from '../../commands/registry';
import type { MenuPosition } from '../../components/ContextMenu';
import { Icon } from '../Icon';
import { BAR, MORE } from '../places';
import type { Destination } from '../signalStore';
import { WindowMenu } from '../WindowMenu';
import './bar.css';

export type BarProps = Readonly<{
  /** The place or page the window is on. */
  current: Destination;
  onSelect: (id: Destination) => void;
  /** More is made of the window's commands. */
  commands: readonly Command[];
  context: CommandContext;
  run: (id: string) => void;
  /** Whether the guide shows beside the place. */
  helpOpen: boolean;
  onHelp: () => void;
}>;

/** The place the thin line follows: before it is work on the routes, after it what they are made of. */
const LINE_AFTER: Destination = 'simulate';
const STEPS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/** Beside the bar, or under it when the bar is a row (up to 740 px). */
const besideBar = (button: HTMLElement): MenuPosition => {
  const { left, right, top, bottom } = button.getBoundingClientRect();
  const nav = button.closest('nav');
  return nav !== null && nav.clientWidth > nav.clientHeight ? { x: left, y: bottom + 4 } : { x: right + 4, y: top };
};

/**
 * The bar of places (T17.W2): an icon over each name, a line between Simulate and Data, and More and Help at the foot.
 * The arrow keys, Home and End move between its buttons.
 */
export function Bar({ current, onSelect, commands, context, run, helpOpen, onHelp }: BarProps) {
  const keyDown = (event: KeyboardEvent<HTMLElement>) => {
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const index = buttons.findIndex((button) => button === event.target);
    const step = STEPS[event.key];
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : step === undefined ? undefined : (index + step + buttons.length) % buttons.length;
    // Keys of the open menu come through here too, because it is drawn inside More.
    if (index < 0 || next === undefined) return;
    event.preventDefault();
    buttons[next]?.focus();
  };
  const hint = (id: string, label: string) => {
    const shortcut = commands.find((command) => command.id === id)?.shortcut;
    return shortcut === undefined ? label : `${label} (${shortcutLabel(shortcut, context.platform)})`;
  };
  return (
    <nav className="yard-bar" aria-label="Places" onKeyDown={keyDown}>
      {BAR.map((item) => (
        <Fragment key={item.id}>
          <button
            type="button"
            aria-current={current === item.id ? 'page' : undefined}
            title={hint(goId(item.id), item.label)}
            onClick={() => {
              onSelect(item.id);
            }}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </button>
          {item.id === LINE_AFTER && <div role="separator" />}
        </Fragment>
      ))}
      <WindowMenu
        label="More"
        className="yard-bar-more"
        current={MORE.some((item) => item.id === current)}
        place={besideBar}
        items={commandMenu(commands, context, run, MORE.map((item) => ({ id: goId(item.id), label: item.label, current: item.id === current })))}
      >
        <Icon name="more" />
        <span>More</span>
      </WindowMenu>
      <button type="button" data-tour="help" aria-expanded={helpOpen} title={hint('app:help', 'Help')} onClick={onHelp}>
        <Icon name="help" />
        <span>Help</span>
      </button>
    </nav>
  );
}
