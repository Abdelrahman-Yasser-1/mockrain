import type { ReactNode } from 'react';

import type { BackendStatus } from '../../api/types';
import type { Platform } from '../../commands/registry';
import { useAdminQuery } from '../../hooks/lb';
import { useOpenEditors } from '../../hooks/unsaved';
import { useDraftCount } from '../../hooks/useKeptDraft';
import { delayOf } from '../../settings/simulate';
import { useSimulation } from '../../simulate/useSimulation';
import { Icon } from '../Icon';
import './status.css';

export type StatusBarProps = Readonly<{
  /** The backend in use. Without one only Help is shown. */
  backend?: BackendStatus;
  platform: Platform;
  /** Whether ⌘ Enter sends the request on the page. */
  sends: boolean;
  /** Runs a command of the window. */
  run: (id: string) => void;
}>;

/** Keep unsaved work visible even when the status details are closed. */
export function StatusBar({ backend, platform, sends, run }: StatusBarProps) {
  return (
    <div role="group" className="yard-status" aria-label="Status">
      {backend && <Drafts backend={backend} />}
      <details
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary aria-label="Status and help" title="Status and help">
          <Icon name="info" />
        </summary>
        <div
          id="yard-details"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('button'))
              event.currentTarget.closest('details')?.removeAttribute('open');
          }}
        >
          {backend && (
            <>
              <Traffic backend={backend} run={run} />
              <Delay backend={backend} run={run} />
            </>
          )}
          <span className="yard-status-end">
            {sends && (
              <span className="yard-status-keys">
                {platform === 'macos' ? '⌘ Enter' : 'Ctrl+Enter'} to send
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                run('go:help');
              }}
            >
              Help
            </button>
          </span>
        </div>
      </details>
    </div>
  );
}

type Part = Readonly<{ backend: BackendStatus; run: (id: string) => void }>;

function Go({
  id,
  title,
  run,
  children,
}: Readonly<{ id: string; title: string; run: Part['run']; children: ReactNode }>) {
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
  const { data } = useAdminQuery<{ total?: number }>(backend.path, '/stats', {
    enabled: running,
    refetchInterval: 5000,
  });
  const total = running ? data?.total : undefined;
  return (
    <Go
      id="go:traffic"
      title={
        total === undefined ? 'Open Traffic' : `Calls since ${backend.name} started. Open Traffic`
      }
      run={run}
    >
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
  return (
    <span title={`Changes in ${backend.name} that are not saved yet`}>
      {count === 1 ? '1 unsaved draft' : `${String(count)} unsaved drafts`}
    </span>
  );
}
