import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';

import { adminGet } from '../api/client';
import { useApi } from '../api/context';
import type { BackendStatus, Definition, HttpRequest } from '../api/types';
import { BodyText } from '../components/BodyText';
import { menuPosition, type MenuPosition } from '../components/ContextMenu';
import { ResponsePanel } from '../components/ResponsePanel';
import { keys } from '../hooks/lb';
import { errorMessage } from '../lib/errors';
import { formatBytes } from '../lib/format';
import { failureOf } from '../mocks/failure';
import { statusText, statusTone } from '../mocks/routes';
import { byteSize, prettyText } from '../mocks/tryIt';
import { ShareSummary } from '../share/ShareSummary';
import { logClock, readLog } from '../traffic/logLines';
import { BackendState, backendPort } from './BackendState';
import { NetworkLine } from './NetworkLine';
import { HEALTH, keepSample, nextStep, sampleCall } from './nextStep';
import { UsePort } from './UsePort';
import { useBackendAddress } from '../hooks/useBackendAddress';
import { Glyph } from '../ui/Glyph';

export type BackendRowProps = Readonly<{
  backend: BackendStatus;
  /** Whether the folder shows, because another backend has the same name. */
  showFolder: boolean;
  /** Whether a sample request got an answer from it before. */
  sampled: boolean;
  /** A start that the engine refused outright. */
  startError?: string | undefined;
  manage: boolean;
  /** An action on a backend runs, so no other one can start. */
  busy: boolean;
  /** What runs on this backend now. */
  doing: 'start' | 'stop' | null;
  onOpen: () => void;
  onStart: () => void;
  onStop: () => void;
  onSettings: () => void;
  onConnect?: (() => void) | undefined;
  onShare?: (() => void) | undefined;
  onMenu: (position: MenuPosition, button: HTMLElement) => void;
}>;

const NEEDS_ADMIN = 'An admin role is required';
const cut = (shown: string, all: string) => `Only the first ${formatBytes(Number(shown))} of ${formatBytes(Number(all))} show here.`;

/** One backend of the Workspace (T17.W7): its state, its address and the one thing to do next. The rest is in its menu. */
export function BackendRow({ backend, showFolder, sampled, startError, manage, busy, doing, onOpen, onStart, onStop, onSettings, onConnect, onShare, onMenu }: BackendRowProps) {
  const api = useApi();
  const addressOf = useBackendAddress();
  const logId = useId();
  const next = useRef<HTMLButtonElement>(null);
  const [asked, setAsked] = useState<HttpRequest | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const sample = useMutation({
    mutationFn: async () => {
      setAsked(null);
      const request = sampleCall(await adminGet<Definition>(api, backend.path, '/definition'));
      setAsked(request);
      return api.tryIt(backend.path, request);
    },
    onSuccess: (reply) => {
      if (reply.status >= 200 && reply.status < 300) keepSample(backend.path);
    },
  });

  const { name, state } = backend;
  const running = state === 'running';
  const crashed = state === 'error' && backend.crashed === true;
  // An answer is about this run of the backend, so it goes with it.
  const { reset } = sample;
  useEffect(() => { if (!running) reset(); }, [running, reset]);
  const step = nextStep(doing === 'start' ? { ...backend, state: 'starting' } : backend, sampled);
  const waits = step.id === 'send' ? sample.isPending : step.id !== 'connect' && (busy || step.id === 'wait');
  const port = backendPort(backend);
  const address = addressOf(backend) ?? (api.team !== null ? `/b/${backend.path}` : port === null ? 'no port' : `:${String(port)}`);
  /** A button that goes away with what it did hands the focus to the next step. */
  const toNext = () => { next.current?.focus(); };
  const act = () => {
    if (waits) return;
    if (step.id === 'start') onStart();
    else if (step.id === 'send') sample.mutate();
    else if (step.id === 'connect') onConnect?.();
  };
  const problem = state === 'error' ? backend.error : null;

  return (
    <li className="ws-row" aria-label={name}>
      <div className="ws-main">
        <div className="ws-name">
          {/* The name opens the backend, and so does a click anywhere on the line that is not on another button. */}
          <h2>
            <button type="button" className="ws-open" aria-label={`Open ${name}`} title={name} onClick={onOpen}>
              {name}
            </button>
          </h2>
          <span className={`ws-state ${state}`}>
            <BackendState backend={backend} word />
          </span>
        </div>
        <div className="ws-where">
          <code>{address}</code>
          {showFolder ? <span className="ws-folder">{backend.path}</span> : null}
          <NetworkLine backend={backend} onSettings={onSettings} />
        </div>
        <div className="ws-do">
          {running ? (
            <button
              type="button"
              className="ghost"
              disabled={!manage}
              title={manage ? undefined : NEEDS_ADMIN}
              aria-disabled={busy || undefined}
              onClick={() => {
                if (busy) return;
                toNext();
                onStop();
              }}
            >
              {doing === 'stop' ? 'Stopping…' : 'Stop'}
            </button>
          ) : null}
          <button
            ref={next}
            type="button"
            className="ws-next"
            data-next={backend.path}
            disabled={!running && !manage}
            title={!running && !manage ? NEEDS_ADMIN : undefined}
            aria-disabled={waits || undefined}
            aria-label={step.id === 'connect' ? `Connect your app to ${name}` : undefined}
            onClick={act}
          >
            {step.id === 'send' && sample.isPending ? 'Sending…' : step.label}
          </button>
          <button type="button" className="ghost ws-more" aria-label={`More actions for ${name}`} aria-haspopup="menu" onClick={(event) => { onMenu(menuPosition(event.currentTarget), event.currentTarget); }}>
            <Glyph name="more" />
          </button>
        </div>
      </div>
      {crashed ? (
        <div className="ws-problem">
          <div className="ws-problem-text">
            <p><strong>{name} ran, and then stopped by itself.</strong> Start it again, or read the log to see why.</p>
            {problem === null ? null : <p className="ws-reason">{problem}</p>}
          </div>
          <UsePort backend={backend} disabled={!manage} />
          <button type="button" aria-expanded={logOpen} aria-controls={logId} onClick={() => { setLogOpen(!logOpen); }}>
            {logOpen ? 'Hide the log' : 'Show the log'}
          </button>
          <div id={logId} className="ws-log" hidden={!logOpen}>
            {logOpen ? <EngineLog backend={backend} /> : null}
          </div>
        </div>
      ) : problem !== null ? (
        <div className="ws-problem">
          <p className="ws-reason">{problem}</p>
          <UsePort backend={backend} disabled={!manage} />
        </div>
      ) : startError !== undefined && !running ? (
        <div className="ws-problem">
          <p className="ws-reason" role="alert">{startError}</p>
        </div>
      ) : null}
      {api.team === null ? <ShareSummary backend={backend} {...(onShare ? { onDetails: onShare } : {})} /> : null}
      {running && !sample.isIdle ? (
        <div className="ws-answer">
          <ResponsePanel
            words={{ title: asked === null ? 'Sample request' : `${asked.method} ${asked.path}`, empty: '', busy: 'Sending…', cancel: 'Cancel' }}
            busy={sample.isPending}
            {...(sample.data === undefined
              ? {}
              : {
                  status: { text: `${String(sample.data.status)} ${statusText(sample.data.status)}`.trim(), tone: statusTone(sample.data.status) },
                  facts: [`${String(sample.data.ms)} ms`, formatBytes(byteSize(sample.data.body))],
                })}
            failure={sample.error === null ? undefined : failureOf(errorMessage(sample.error))}
            actions={sample.isPending ? null : <button type="button" className="ghost" onClick={() => { reset(); toNext(); }}>Close</button>}
            note={sample.data === undefined ? null : (
              <>
                {asked?.path === HEALTH ? <p className="md-response-note">No route here answers without a value, a sign-in or a key, so this only asks if the backend is there.</p> : null}
                <BodyText label={`Answer of ${name}`} text={prettyText(sample.data.body)} language="plaintext" cut={cut} />
              </>
            )}
          />
        </div>
      ) : null}
    </li>
  );
}

/** The last lines of a backend that stopped by itself, newest first. The status has some at once, and the file has more. */
function EngineLog({ backend }: Readonly<{ backend: BackendStatus }>) {
  const api = useApi();
  const log = useQuery({ queryKey: keys.admin(backend.path, 'engine-log'), queryFn: () => api.engineLog(backend.path) });
  const lines = readLog(log.data === undefined || log.data.length === 0 ? backend.logTail : log.data);
  return (
    <div role="region" aria-label={`Log of ${backend.name}`} tabIndex={0}>
      {log.error === null ? null : <p role="alert">{errorMessage(log.error)}</p>}
      {lines.length === 0 ? <p>{log.isPending ? 'Reading the log…' : 'The engine wrote nothing.'}</p> : (
        <ol>
          {lines.map((line) => (
            <li key={line.index} data-level={line.level}>
              {line.at === null ? null : <time>{logClock(line.at)}</time>}
              <span>{line.level === 'info' ? '' : `${line.level === 'warn' ? 'Warning' : 'Error'}: `}{line.message}{line.details === '' ? '' : ` · ${line.details}`}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
