import { type KeyboardEvent } from 'react';

import { commandMenu, type Menus } from '../../commands/commandMenu';
import { goId, shortcutLabel } from '../../commands/registry';
import { useMedia } from '../../hooks/useMedia';
import { Glyph } from '../../ui/Glyph';
import { BAR, MORE } from '../places';
import type { Destination } from '../signalStore';
import { WindowMenu } from '../WindowMenu';
import './bar.css';

export type BarProps = Readonly<{
  current: Destination;
  onSelect: (id: Destination) => void;
  menus: Menus;
}>;

const STEPS: Readonly<Record<string, number>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

export function Bar({ current, onSelect, menus }: BarProps) {
  const compact = useMedia('(max-width: 850px)');
  const narrow = useMedia('(max-width: 960px)');
  const medium = useMedia('(max-width: 1080px)');
  const count = compact ? 3 : narrow ? 4 : medium ? 5 : BAR.length;
  const more = [...BAR.slice(count), ...MORE];
  const keyDown = (event: KeyboardEvent<HTMLElement>) => {
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const index = buttons.findIndex((button) => button === event.target);
    const step = STEPS[event.key];
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : step === undefined
            ? undefined
            : (index + step + buttons.length) % buttons.length;
    // Keys of the open menu come through here too, because it is drawn inside More.
    if (index < 0 || next === undefined) return;
    event.preventDefault();
    buttons[next]?.focus();
  };
  const hint = (id: string, label: string) => {
    const command = menus.commands.find((item) => item.id === id);
    const shortcut = command?.shortcut ?? command?.also;
    return shortcut === undefined
      ? label
      : `${label} (${shortcutLabel(shortcut, menus.context.platform)})`;
  };
  return (
    <nav className="yard-bar" aria-label="Places" onKeyDown={keyDown}>
      {BAR.slice(0, count).map((item) => (
        <button
          key={item.id}
          type="button"
          aria-current={current === item.id ? 'page' : undefined}
          title={hint(goId(item.id), item.label)}
          onClick={() => {
            onSelect(item.id);
          }}
        >
          <span>{item.label}</span>
        </button>
      ))}
      <WindowMenu
        label="More"
        className="yard-bar-more"
        current={more.some((item) => item.id === current)}
        items={commandMenu(
          menus,
          more.map((item) => ({
            id: goId(item.id),
            label: item.label,
            current: item.id === current,
          })),
        )}
      >
        <span data-tour="help">More</span>
        <Glyph name="down" />
      </WindowMenu>
    </nav>
  );
}
