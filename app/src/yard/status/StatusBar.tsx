import type { ReactNode } from 'react';

import type { BackendStatus } from '../../api/types';
import type { Platform } from '../../commands/registry';
import { useAdminQuery } from '../../hooks/lb';
import { useOpenEditors } from '../../hooks/unsaved';
import { useDraftCount } from '../../hooks/useKeptDraft';
import { delayOf } from '../../settings/simulate';
import { useSimulation } from '../header/useSimulation';
import { Icon } from '../Icon';
import './status.css';

export type StatusBarProps = Readonly<{
  /** The backend in use. Without one the bar has only Help. */
  backend?: BackendStatus;
  platform: Platform;
  /** Whether ⌘ Enter sends the request on the page. */
  sends: boolean;
  /** Runs a command of the window. */
  run: (id: string) => void;
  helpOpen: boolean;
  onHelp: () => void;
}>;

/**
 * The status bar (T17.W2): the calls and the delay of the backend in use, its unsaved drafts, the keys that send, and
 * Help. Each part that asks the engine does so by itself every five seconds, so the window does not draw again.
 */
export function StatusBar({ backend, platform, sends, run, helpOpen, onHelp }: StatusBarProps) {
  return (
    <footer className="yard-status" aria-label="Status">
      {backend && (
        <>
          <Traffic backend={backend} run={run} />
          <Delay backend={backend} run={run} />
          <Drafts backend={backend} />
        </>
      )}
      <span className="yard-status-end">
        {sends && <span className="yard-status-keys">{platform === 'macos' ? '⌘ Enter' : 'Ctrl+Enter'} to send</span>}
        <button type="button" aria-expanded={helpOpen} onClick={onHelp}>
          Help
        </button>
      </span>
    </footer>
  );
}

type Part = Readonly<{ backend: BackendStatus; run: (id: string) => void }>;

function Go({ id, title, run, children }: Readonly<{ id: string; title: string; run: Part['run']; children: ReactNode }>) {
  return (
    <button
      type="button"
      title={title}
      onClick={() => {
        run(id);
      }}
    >
      {children}
    </button>
  );
}

function Traffic({ backend, run }: Part) {
  const running = backend.state === 'running';
  const { data } = useAdminQuery<{ total?: number }>(backend.path, '/stats', { enabled: running, refetchInterval: 5000 });
  const total = running ? data?.total : undefined;
  return (
    <Go id="go:traffic" title={total === undefined ? 'Open Traffic' : `Calls since ${backend.name} started. Open Traffic`} run={run}>
      <Icon name="traffic" />
      {total === undefined ? 'Traffic' : `Traffic · ${total.toLocaleString('en-US')}`}
    </Go>
  );
}

function Delay({ backend, run }: Part) {
  const now = useSimulation(backend);
  if (now === undefined) return null;
  const delay = delayOf(now.network);
  const asks = now.network.testMode === true && delay !== 'No delay';
  return (
    <Go
      id="go:simulate"
      title={`${asks ? 'Test mode is on, so only a request that asks for this delay gets it.' : 'The delay before each answer.'} Open Simulate`}
      run={run}
    >
      <Icon name="sliders" />
      {delay}
    </Go>
  );
}

function Drafts({ backend }: Readonly<{ backend: BackendStatus }>) {
  const count = useDraftCount(backend.path) + useOpenEditors();
  if (count === 0) return null;
  return <span title={`Changes in ${backend.name} that are not saved yet`}>{count === 1 ? '1 unsaved draft' : `${String(count)} unsaved drafts`}</span>;
}
