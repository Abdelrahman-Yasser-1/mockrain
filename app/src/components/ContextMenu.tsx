import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';

import './context-menu.css';

export type MenuAction = Readonly<{
  id: string;
  label: string;
  shortcut?: string;
  disabledReason?: string;
  danger?: boolean;
  /** What is said beside the name, such as a state or a port. It is part of the item's name for a screen reader. */
  detail?: string;
  /** Drawn before the name. The name and the detail must say the same. */
  icon?: ReactNode;
  /** The open page or the backend in use: it is marked, and the menu opens on it. */
  current?: boolean;
  onSelect: () => void;
}>;
export type MenuItem = MenuAction | Readonly<{ id: string; separator: true }> |
  Readonly<{ id: string; label: string; children: readonly MenuAction[]; disabledReason?: string }>;
export type MenuPosition = Readonly<{ x: number; y: number }>;
export type ContextMenuProps = Readonly<{
  label: string;
  items: readonly MenuItem[];
  position: MenuPosition | null;
  onClose: () => void;
  returnFocus?: HTMLElement | null;
  /** The button that opens and closes this menu: a press on it is not a press outside. The focus goes back to it. */
  anchor?: HTMLElement | null;
}>;

/** The space between a menu and the edge of the window. */
const EDGE = 4;

/** Call from contextmenu, Shift+F10/Menu, or a persistent menu button. */
export function menuPosition(element: HTMLElement): MenuPosition {
  const rect = element.getBoundingClientRect();
  return { x: rect.left, y: rect.bottom };
}

function MenuLevel({ label, items, position, onClose, onBack, onChoose }: Readonly<{
  label: string;
  items: readonly MenuItem[];
  position: MenuPosition;
  onClose: () => void;
  onBack?: () => void;
  onChoose: (action: MenuAction) => void;
}>) {
  const root = useRef<HTMLDivElement>(null);
  const prefix = useId();
  const [submenu, setSubmenu] = useState<Readonly<{ id: string; position: MenuPosition }> | null>(null);
  const search = useRef({ text: '', time: 0 });
  useLayoutEffect(() => {
    const menu = root.current;
    if (!menu) return;
    const rect = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(0, Math.min(position.x, window.innerWidth - rect.width - EDGE))}px`;
    menu.style.top = `${Math.max(0, Math.min(position.y, window.innerHeight - rect.height - EDGE))}px`;
    (menu.querySelector<HTMLElement>(':scope > [aria-current="true"]') ?? menu.querySelector<HTMLElement>(':scope > [role="menuitem"]') ?? menu).focus();
  }, [position.x, position.y]);
  const buttons = () => [...(root.current?.querySelectorAll<HTMLButtonElement>(':scope > [role="menuitem"]') ?? [])];
  const openSubmenu = (id: string) => { setSubmenu({ id, position: positionForSubmenu(root.current, id, position) }); };
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof Element && event.target.closest('[role="menu"]') !== root.current) return;
    if (/^[1-9]$/.test(event.key) && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
      const match = items.find((item) => 'shortcut' in item && item.shortcut === event.key);
      if (match && 'onSelect' in match && !match.disabledReason) {
        event.preventDefault();
        onChoose(match);
        return;
      }
    }
    const entries = buttons();
    const index = entries.indexOf(document.activeElement as HTMLButtonElement);
    let next: number | undefined;
    switch (event.key) {
      case 'ArrowDown': next = (index + 1) % entries.length; break;
      case 'ArrowUp': next = (index - 1 + entries.length) % entries.length; break;
      case 'Home': next = 0; break;
      case 'End': next = entries.length - 1; break;
      case 'Escape': event.preventDefault(); event.stopPropagation(); onClose(); return;
      case 'Tab': next = (index + (event.shiftKey ? entries.length - 1 : 1)) % entries.length; break;
      case 'ArrowLeft': if (onBack) { event.preventDefault(); onBack(); } return;
      case 'ArrowRight': {
        const item = items.find((entry) => entry.id === entries[index]?.dataset.item);
        if (item && 'children' in item && !item.disabledReason) { event.preventDefault(); openSubmenu(item.id); }
        return;
      }
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && event.key !== ' ') {
          const now = event.timeStamp;
          const previous = now - search.current.time < 700 ? search.current.text : '';
          const value = previous + event.key.toLocaleLowerCase();
          search.current = { text: value, time: now };
          const needle = value === (value[0] ?? '').repeat(value.length) ? value[0] : value;
          for (let offset = 1; offset <= entries.length; offset++) {
            const candidate = (index + offset) % entries.length;
            if (entries[candidate]?.dataset.label?.startsWith(needle ?? '')) { next = candidate; break; }
          }
        }
    }
    if (next !== undefined) { event.preventDefault(); entries[next]?.focus(); }
  }
  return <div className="md-context-menu" role="menu" aria-label={label} tabIndex={-1} ref={root} onKeyDown={keyDown}>
    {items.map((item) => {
      if ('separator' in item) return <div key={item.id} role="separator" className="md-menu-separator" />;
      const nested = 'children' in item;
      const open = nested && submenu?.id === item.id;
      const description = `${prefix}-${item.id}-reason`;
      return <button key={item.id} type="button" role="menuitem" tabIndex={-1}
        aria-label={'detail' in item && item.detail ? `${item.label}, ${item.detail}` : item.label}
        aria-current={'current' in item && item.current ? 'true' : undefined} data-item={item.id} data-label={item.label.toLocaleLowerCase()}
        className={'danger' in item && item.danger ? 'md-menu-danger' : undefined}
        aria-disabled={Boolean(item.disabledReason)} aria-describedby={item.disabledReason ? description : undefined}
        aria-haspopup={nested ? 'menu' : undefined} aria-expanded={nested ? open : undefined}
        title={item.disabledReason}
        onFocus={() => { if (!open) setSubmenu(null); }}
        onClick={() => { if (item.disabledReason) return; if (nested) openSubmenu(item.id); else onChoose(item); }}>
        {'icon' in item && item.icon}
        <span className="md-menu-label">{item.label}</span>
        {'detail' in item && item.detail && <span className="md-menu-detail">{item.detail}</span>}
        {'shortcut' in item && item.shortcut && <kbd>{item.shortcut}</kbd>}
        {nested && <span aria-hidden="true">›</span>}
        {item.disabledReason && <span id={description} role="tooltip" className="md-menu-reason">{item.disabledReason}</span>}
      </button>;
    })}
    {items.map((item) => 'children' in item && submenu?.id === item.id && <MenuLevel key={item.id}
      label={item.label} items={item.children} position={submenu.position}
      onClose={onClose} onChoose={onChoose} onBack={() => {
        setSubmenu(null);
        buttons().find((button) => button.dataset.item === item.id)?.focus();
      }} />)}
  </div>;
}

function positionForSubmenu(root: HTMLElement | null, id: string, fallback: MenuPosition): MenuPosition {
  const button = [...(root?.querySelectorAll<HTMLElement>(':scope > [role="menuitem"]') ?? [])].find((item) => item.dataset.item === id);
  const rect = button?.getBoundingClientRect();
  return rect ? { x: rect.right, y: rect.top } : fallback;
}

export function ContextMenu({ position, ...props }: ContextMenuProps) {
  // A keyed child gives each opening a fresh navigation state.
  return position ? <OpenMenu {...props} position={position} /> : null;
}

function OpenMenu({ label, items, position, onClose, returnFocus, anchor }: ContextMenuProps & Readonly<{ position: MenuPosition }>) {
  const container = useRef<HTMLDivElement>(null);
  const [previous] = useState(() => anchor ?? returnFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null));
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const element = container.current;
    const outside = (event: PointerEvent | MouseEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target) && !anchor?.contains(event.target)) closeRef.current();
    };
    const close = () => { closeRef.current(); };
    // A browser can commit the menu while the click that opened it is still bubbling to document, so the outside
    // listeners start on the next task; otherwise that same click closes the menu at once.
    const listen = window.setTimeout(() => {
      document.addEventListener('pointerdown', outside);
      document.addEventListener('click', outside);
    }, 0);
    window.addEventListener('resize', close);
    return () => {
      window.clearTimeout(listen);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('click', outside);
      window.removeEventListener('resize', close);
      if (previous?.isConnected && (element?.contains(document.activeElement) || document.activeElement === document.body)) previous.focus();
    };
  }, [previous, anchor]);
  return createPortal(<div ref={container}><MenuLevel label={label} items={items} position={position} onClose={onClose}
    onChoose={(action) => { onClose(); action.onSelect(); }} /></div>, document.body);
}
