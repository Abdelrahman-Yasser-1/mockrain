import type { KeyboardEvent, PointerEvent } from 'react';

import type { BackendStatus } from '../api/types';
import mark from '../assets/brand-mark.svg';
import darkLogo from '../assets/wordmark-dark.svg';
import lightLogo from '../assets/wordmark-light.svg';
import { BRAND } from '../brand';
import { currentPlatform, shortcutLabel, SHORTCUTS } from '../commands/registry';
import { useDark } from '../design/useDark';
import { backendPort, BackendState, STATE_WORD } from './BackendState';
import { BackendSwitcher } from './BackendSwitcher';
import { Icon } from './Icon';
import { RAIL, RAIL_FOOT, type RailId } from './places';
import { RAIL_DEFAULT, RAIL_MAX, RAIL_MIN } from './railLayout';

export type RailProps = Readonly<{
  current: RailId | null;
  onSelect: (id: RailId) => void;
  /** The backend the window is in, for the card under the logo. */
  backend?: BackendStatus;
  /** Every backend, for the card's count on the Workspace. */
  backends?: readonly BackendStatus[];
  /** Opens another backend from the card. */
  onSwitch?: (path: string) => void;
  /** Whether only the icons show, and how to change it (T17.S2b). */
  compact?: boolean;
  onCompact?: () => void;
  onGuide?: () => void;
  account?: Readonly<{ label: string; initials: string; onOpen: () => void }>;
  /** The sidebar's width in px and how to change it, for the handle on its edge (T17.S2b). */
  width?: number;
  onResize?: (width: number) => void;
}>;

type Item = (typeof RAIL)[number];
type FootItem = (typeof RAIL_FOOT)[number];
const groupOf = (item: Item): string | undefined => ('group' in item ? item.group : undefined);

/**
 * The Studio 2 sidebar (T17.S2): the product's mark and name, a card for the backend in use, Workspace, the Develop
 * group, then Agents, Share and Settings, with Quick guide, What's new, About and
 * the account at its foot. Below 1020 px it keeps only
 * the icons. Arrow keys move focus between places.
 */
export function Rail({ current, onSelect, backend, backends = [], onSwitch, compact = false, onCompact, onGuide, account, width, onResize }: RailProps) {
  const logo = useDark() ? darkLogo : lightLogo;
  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [
      ...(event.currentTarget.closest('nav')?.querySelectorAll<HTMLButtonElement>('.yard-rail-item') ?? []),
    ];
    const step = event.key === 'ArrowDown' ? 1 : -1;
    items[(items.indexOf(event.currentTarget) + step + items.length) % items.length]?.focus();
  }
  const running = backends.filter((b) => b.state === 'running').length;
  const port = backend ? backendPort(backend) : null;
  const groups: { label: string | undefined; items: Item[] }[] = [];
  for (const item of RAIL) {
    const last = groups.at(-1);
    if (last && last.label === groupOf(item)) last.items.push(item);
    else groups.push({ label: groupOf(item), items: [item] });
  }
  const platform = currentPlatform();
  const summary = backend ? (
    <>
      <BackendState state={backend.state} />
      <span className="yard-project-text">
        <strong>{backend.name}</strong>
        <small>
          {STATE_WORD[backend.state]}
          {port === null ? '' : ` · :${String(port)}`}
        </small>
      </span>
    </>
  ) : (
    <span className="yard-project-text">
      <strong>{backends.length === 1 ? '1 backend' : `${String(backends.length)} backends`}</strong>
      <small>{`${String(running)} running`}</small>
    </span>
  );
  const button = (item: Item | FootItem) => (
    <button
      key={item.id}
      type="button"
      className="yard-rail-item"
      aria-current={current === item.id ? 'page' : undefined}
      title={item.label}
      onClick={() => {
        onSelect(item.id);
      }}
      onKeyDown={keyDown}
    >
      <Icon name={item.icon} />
      <span>{item.label}</span>
    </button>
  );
  return (
    <nav className="yard-rail" aria-label="Places">
      <div className="yard-brand">
        <span role="img" aria-label={BRAND.product.shortName}>
          <img className="yard-mark" src={mark} alt="" width={30} height={30} />
          <img className="yard-brand-name" src={logo} alt="" width={115} height={32} />
        </span>
        {onCompact && (
          <button
            type="button"
            className="signal-quiet yard-rail-compact"
            aria-label={compact ? 'Show the sidebar names' : 'Show the sidebar icons only'}
            title={`${compact ? 'Show names' : 'Icons only'} (${shortcutLabel(SHORTCUTS[platform]['view:compact-rail'] ?? { key: 'b' }, platform)})`}
            onClick={onCompact}
          >
            <Icon name="sidebar" />
          </button>
        )}
      </div>
      <div className="yard-project" role="group" aria-label="Backend in use">
        {onSwitch && backends.length > 0 ? (
          <BackendSwitcher variant="card" backend={backend} backends={backends} onSwitch={onSwitch}>
            {summary}
          </BackendSwitcher>
        ) : (
          summary
        )}
      </div>
      {groups.map((group) => (
        <div key={group.label ?? group.items[0]?.id} className="yard-rail-group">
          {group.label !== undefined && (
            <div className="yard-rail-label" aria-hidden="true">
              {group.label}
            </div>
          )}
          {group.items.map(button)}
        </div>
      ))}
      <div className="yard-rail-foot">
        {onGuide && (
          <button type="button" className="yard-rail-guide" title="Quick guide" onClick={onGuide}>
            <Icon name="book" />
            <span>Quick guide</span>
          </button>
        )}
        {RAIL_FOOT.map(button)}
        {account && (
          <button
            type="button"
            className="yard-avatar"
            aria-label={`Account: ${account.label}`}
            title={account.label}
            onClick={account.onOpen}
          >
            {account.initials}
          </button>
        )}
      </div>
      {width === undefined || onResize === undefined ? null : <ResizeHandle width={width} onResize={onResize} />}
    </nav>
  );
}

/**
 * The sidebar's edge (T17.S2b): drag it, or use the arrow keys, to make the sidebar 207 to 320 px wide. Home and End
 * go to either end, and a double click goes back to the usual width.
 */
function ResizeHandle({ width, onResize }: { width: number; onResize: (width: number) => void }) {
  const down = (event: PointerEvent<HTMLDivElement>) => {
    const left = event.currentTarget.parentElement?.getBoundingClientRect().left ?? 0;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const move = (moved: globalThis.PointerEvent) => {
      onResize(moved.clientX - left);
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  };
  return (
    <div
      className="yard-rail-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label="Sidebar width"
      aria-valuemin={RAIL_MIN}
      aria-valuemax={RAIL_MAX}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={down}
      onDoubleClick={() => {
        onResize(RAIL_DEFAULT);
      }}
      onKeyDown={(event) => {
        const next =
          event.key === 'ArrowLeft' ? width - 8 : event.key === 'ArrowRight' ? width + 8 : event.key === 'Home' ? RAIL_MIN : event.key === 'End' ? RAIL_MAX : null;
        if (next === null) return;
        event.preventDefault();
        onResize(next);
      }}
    />
  );
}
