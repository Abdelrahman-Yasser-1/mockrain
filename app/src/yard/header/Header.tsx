import type { ReactNode } from 'react';

import type { BackendStatus } from '../../api/types';
import mark from '../../assets/brand-mark.svg';
import silver from '../../assets/brand-mark-dark.svg';
import { Glyph } from '../../ui/Glyph';
import { BRAND } from '../../brand';
import type { Menus } from '../../commands/commandMenu';
import { disabledReason, shortcutLabel } from '../../commands/registry';
import { Icon } from '../Icon';
import { AccountMenu, type Account } from './AccountMenu';
import { BackendMenu } from './BackendMenu';
import { StatePill } from './StatePill';
import './header.css';

export type HeaderProps = Readonly<{
  /** Home uses the most recently selected backend. */
  backend?: BackendStatus;
  backends: readonly BackendStatus[];
  /** The server of this window does not answer, so the state of the backend is not known. */
  lost?: boolean;
  /** Every button runs a command of the window, so its error shows where the others do. */
  menus: Menus;
  /** Whether the list of routes shows; undefined where there is no list to hide. */
  routesShown?: boolean;
  tone: 'light' | 'dark';
  /** The person signed in to the web dashboard. */
  account?: Account;
  /** The simulation pill, which stands beside the state. */
  places?: ReactNode;
  details?: ReactNode;
  address?: string | null;
  children?: ReactNode;
}>;

/**
 * The header (T17.W2): the wordmark, the button for the routes, the backend with its state, Quick open, Connect, the
 * tone and the account. Its empty parts drag the window.
 */
export function Header({
  backend,
  backends,
  lost = false,
  menus,
  routesShown,
  tone,
  account,
  places,
  address,
  details,
  children,
}: HeaderProps) {
  const { commands, context, run } = menus;
  const keysOf = (id: string) => {
    const shortcut = commands.find((command) => command.id === id)?.shortcut;
    return shortcut === undefined ? '' : shortcutLabel(shortcut, context.platform);
  };
  const toggle = commands.find(({ id }) => id === 'backend:start-stop');
  const reason = toggle && disabledReason(toggle, context);
  const other = tone === 'dark' ? 'light' : 'dark';
  return (
    <header className="yard-header" data-tauri-drag-region="deep">
      <div className="yard-top" data-tauri-drag-region="deep">
        <span className="yard-logo" role="img" aria-label={BRAND.product.shortName}>
          <img className="yard-mark" src={tone === 'dark' ? silver : mark} alt="" />
          <strong>{BRAND.product.shortName.toLowerCase()}</strong>
        </span>
        {places}
        <span className="yard-drag" data-tauri-drag-region="deep" />
        {backend && (
          <button
            type="button"
            className="yard-connect"
            aria-label="Connect"
            title={`Connect your app to ${backend.name}`}
            onClick={() => {
              run('backend:connect');
            }}
          >
            <Icon name="link" />
            <span>Connect</span>
          </button>
        )}
        <button
          type="button"
          className="yard-search"
          aria-label={`Quick open ${keysOf('app:search')}`}
          title={`Quick open (${keysOf('app:search')})`}
          onClick={() => {
            run('app:search');
          }}
        >
          <Icon name="search" />
          <span>Quick open</span> <kbd>{keysOf('app:search')}</kbd>
        </button>
        <button
          type="button"
          className="yard-icon-button"
          aria-label={`Use ${other} mode`}
          title={`${other === 'dark' ? 'Dark' : 'Light'} mode`}
          onClick={() => {
            run(`app:appearance:${other}`);
          }}
        >
          <Icon name={other === 'dark' ? 'moon' : 'sun'} />
        </button>
        {account && <AccountMenu account={account} />}
      </div>
      <div className="yard-head">
        {routesShown !== undefined && (
          <button
            type="button"
            className="yard-icon-button"
            id="yard-routes-toggle"
            aria-controls="mocks-routes"
            aria-expanded={routesShown}
            aria-label="Show or hide the routes"
            title={`${routesShown ? 'Hide' : 'Show'} the routes (${keysOf('view:toggle-routes')})`}
            onClick={() => {
              run('view:toggle-routes');
            }}
          >
            <Icon name="sidebar" />
          </button>
        )}
        <BackendMenu backend={backend} backends={backends} menus={menus} />
        {backend && <StatePill lost={lost} backend={backend} menus={menus} />}

        {address && (
          <button
            className="yard-address"
            type="button"
            title={address}
            aria-label={`Copy address: ${address}`}
            onClick={() => {
              run('backend:copy-address');
            }}
          >
            <span>{address}</span>
            <Glyph name="copy" />
          </button>
        )}
        <span className="yard-drag" />
        {!lost && children}
        {backend && toggle && (
          <button
            type="button"
            className={context.running ? 'yard-stop' : 'primary'}
            title={reason ?? toggle.title}
            disabled={lost || reason !== undefined}
            onClick={() => {
              run(toggle.id);
            }}
          >
            <Icon name={context.running ? 'stop' : 'play'} />
            {context.running ? 'Stop backend' : 'Start backend'}
          </button>
        )}
        {details}
      </div>
    </header>
  );
}
