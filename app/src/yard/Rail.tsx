import type { KeyboardEvent } from 'react';

import type { BackendStatus } from '../api/types';
import mark from '../assets/brand-mark.svg';
import darkLogo from '../assets/wordmark-dark.svg';
import lightLogo from '../assets/wordmark-light.svg';
import { BRAND } from '../brand';
import { useDark } from '../design/useDark';
import { backendPort, BackendState, STATE_WORD } from './BackendState';
import { BackendSwitcher } from './BackendSwitcher';
import { Icon } from './Icon';
import { RAIL, RAIL_FOOT, type RailId } from './places';

export type RailProps = Readonly<{
  current: RailId | null;
  onSelect: (id: RailId) => void;
  /** The backend the window is in, for the card under the logo. */
  backend?: BackendStatus;
  /** Every backend, for the card's count on the Workspace. */
  backends?: readonly BackendStatus[];
  /** Opens another backend from the card. */
  onSwitch?: (path: string) => void;
  onGuide?: () => void;
  account?: Readonly<{ label: string; initials: string; onOpen: () => void }>;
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
export function Rail({ current, onSelect, backend, backends = [], onSwitch, onGuide, account }: RailProps) {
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
    </nav>
  );
}
