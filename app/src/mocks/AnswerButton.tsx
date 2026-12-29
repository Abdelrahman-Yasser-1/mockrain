import { useState } from 'react';
import type { EndpointDef, Scenarios, RequestEntry } from '../api/types';
import { useRefresh } from '../hooks/lb';
import { ActiveResponse } from './ActiveResponse';
import { choicesOf, NORMAL } from './choices';
import { statusTone, statusText } from './routes';
import { useNow } from './useNow';
import { useRouteLog } from './useRouteLog';
import { forRoute } from './tryIt';
import { kindOf } from './kinds';

type Props = {
  backend: string;
  endpoint: EndpointDef;
  scenarios: Scenarios;
  canWrite: boolean;
  entries: readonly RequestEntry[];
  basePath: string | undefined;
};
export function AnswerButton(props: Props) {
  const { endpoint, scenarios, canWrite, entries, basePath } = props;
  const [anchor, setAnchor] = useState<HTMLElement | null>();
  const picked = scenarios.active[endpoint.id];
  const calls =
    picked && endpoint.scenarios?.[picked]?.then
      ? entries.filter(forRoute(endpoint, basePath))
      : [];
  const { now: current } = useNow(props.backend, endpoint, scenarios, { entries: calls });
  if (kindOf(endpoint) === 'websocket') return <span>WebSocket</span>;
  const choice = choicesOf(endpoint, picked).find((item) => item.key === current.key);
  if (!choice) return null;
  const { status, label } = choice;
  const words = status !== null && choice.key === NORMAL ? statusText(status) || label : label;
  const answer = (
    <>
      {status !== null && <b className={'sky-code ' + statusTone(status)}>{status}</b>}{' '}
      <span>{words}</span>
    </>
  );
  if (!canWrite) return <span className="sky-answer">{answer}</span>;
  return (
    <>
      <button
        type="button"
        className="sky-answer"
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        aria-label={`Change ${endpoint.method} ${endpoint.path} answer, ${status === null ? '' : String(status) + ' '}${words}`}
        onKeyDown={(event) => {
          if (event.currentTarget.closest('[role=tree]')) event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          setAnchor(anchor ? null : event.currentTarget);
        }}
      >
        {answer}
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" />
        </svg>
      </button>
      {anchor !== undefined && (
        <AnswerMenu
          {...props}
          entries={calls}
          anchor={anchor}
          close={() => {
            setAnchor(null);
          }}
        />
      )}
    </>
  );
}

// Only an opened menu needs mutations. Keep it mounted for Undo, without polling per route.
function AnswerMenu({
  backend,
  endpoint,
  basePath,
  entries,
  scenarios,
  anchor,
  close,
}: Props & { anchor: HTMLElement | null; close: () => void }) {
  const log = useRouteLog(backend, endpoint, basePath, false);
  const active = useNow(backend, endpoint, scenarios, { ...log, entries });
  return (
    <ActiveResponse
      backend={backend}
      endpoint={endpoint}
      active={active}
      log={log}
      canWrite
      onSaved={useRefresh(backend)}
      onShow={() => undefined}
      onNew={() => undefined}
      menu={{ anchor, close }}
    />
  );
}
