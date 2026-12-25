import { useState, type ReactNode } from 'react';

import { ContextMenu, type MenuItem, type MenuPosition } from '../components/ContextMenu';

export type WindowMenuProps = Readonly<{
  /** The menu's name, and the button's when `buttonLabel` is not given. */
  label: string;
  buttonLabel?: string;
  items: readonly MenuItem[];
  className?: string;
  id?: string;
  title?: string;
  /** The button of an open page, as More is while one of its pages is open. */
  current?: boolean;
  /** Where the menu opens. Under the button by default. */
  place?: (button: HTMLElement) => MenuPosition;
  children: ReactNode;
}>;

const under = (button: HTMLElement): MenuPosition => {
  const { left, bottom } = button.getBoundingClientRect();
  return { x: left, y: bottom + 4 };
};

/** A button of the header or the bar that opens a menu. A second press closes it, and Escape gives the focus back. */
export function WindowMenu({ label, buttonLabel, items, className, id, title, current = false, place = under, children }: WindowMenuProps) {
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  return (
    <>
      <button
        ref={setButton}
        type="button"
        id={id}
        className={className}
        aria-label={buttonLabel ?? label}
        aria-haspopup="menu"
        aria-expanded={position !== null}
        aria-current={current ? 'true' : undefined}
        title={title}
        onClick={() => {
          setPosition(position === null && button !== null ? place(button) : null);
        }}
      >
        {children}
      </button>
      <ContextMenu
        label={label}
        items={items}
        position={position}
        anchor={button}
        onClose={() => {
          setPosition(null);
        }}
      />
    </>
  );
}
