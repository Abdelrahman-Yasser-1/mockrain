import { useInitialItem, usePageItem } from '../yard/browserHistory';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

import { useBackendAddress } from '../hooks/useBackendAddress';
import { clockTime } from '../lib/clock';
import { useApi } from '../api/context';
import { atLeast } from '../api/team';
import type { BackendStatus, Definition, EndpointDef, RequestEntry } from '../api/types';
import { NO_HEADERS } from '../calls/CallDetail';
import { responseLabel, routeOf, SENT_FROM, sentFrom } from '../calls/calls';
import { CallTable, type CallColumn } from '../calls/CallTable';
import { useEverySend } from '../calls/history';
import { CallName, CallStatus } from '../calls/parts';
import { useToast } from '../components';
import { markUsed } from '../guide/usage';
import { useAdminQuery } from '../hooks/lb';
import { useRole } from '../hooks/team';
import { useRequestLog } from '../hooks/useRequestLog';
import { errorMessage } from '../lib/errors';
import { matchSends } from '../lib/sends';
import { ErrorNote } from '../ui/bits';
import { Icon } from '../yard/Icon';
import { useCleared, wasCleared } from './cleared';
import { replayOf, replayRow } from './detail';
import { LastHourBars } from './LastHourBars';
import { problemsOf, RequestDetail } from './RequestDetail';
import { clock, filterTraffic, lastHour, NO_TRAFFIC_FILTERS, SOURCE_NAMES, SOURCES, STATUS_GROUPS, toHar, trafficKey, type StatusGroup, type TrafficFilters } from './traffic';
import { Glyph } from '../ui/Glyph';

const STATUS_NAMES: Readonly<Record<StatusGroup, string>> = { all: 'All statuses', '2xx': '2xx Success', '3xx': '3xx Redirect', '4xx': '4xx Client error', '5xx': '5xx Server error', closed: 'Closed' };

/** Ticks every thirty seconds so the last-hour line moves on while nothing arrives. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

/** A call sent again and waiting for its row: the newest id before it was sent, and what was sent. */
type Awaited = Readonly<{ after: number; method: string; url: string }>;
const calls = (count: number): string => `${count.toLocaleString('en')} ${count === 1 ? 'call' : 'calls'}`;

export type LiveRequestsProps = Readonly<{
  backend: BackendStatus;
  onOpenRequests?: (() => void) | undefined;
  /** Opens a route by its id, without sending it. */
  onOpenRoute: (id: string, endpoints: readonly EndpointDef[]) => void;
  onOpenRoutes: () => void;
  visibleSection?: boolean;
  /** The key of the request that is open first. */
  shows?: string | null;
}>;

/**
 * Requests in Traffic (T17.W4): every call that reached the backend, newest first, with its source and the response it
 * got. A row opens in place. The filters, the last-hour line, Pause, Export HAR and Clear with Undo change only what
 * shows here: the engine keeps its log, and History keeps what was sent from this app.
 */
export function LiveRequests({ backend, onOpenRequests, onOpenRoute, onOpenRoutes, shows: requested, visibleSection = true }: LiveRequestsProps) {
  const restored = useInitialItem();
  const shows = requested ?? (restored?.includes('@') ? restored : null);
  const api = useApi();
  const { addToast } = useToast();
  const canSend = atLeast(useRole(), 'editor');
  const log = useRequestLog(backend.path);
  const { rows: history, refresh } = useEverySend(backend.path, log.entries.at(-1)?.at);
  const definition = useAdminQuery<Definition>(backend.path, '/definition');
  const now = useNow();
  const [cleared, setCleared] = useCleared(backend.path);
  const [paused, setPaused] = useState<readonly RequestEntry[] | null>(null);
  const [filters, setFilters] = useState<TrafficFilters>(NO_TRAFFIC_FILTERS);
  const [open, setOpen] = useState<string | null>(shows);
  usePageItem(visibleSection ? open ?? 'live' : undefined);
  const [goTo, setGoTo] = useState<string | null>(shows);
  /** The call that another place asked for. It shows also when Traffic was cleared after it, until it is cleared here. */
  const [asked, setAsked] = useState(shows);
  /** The open call itself, so that it stays when thousands of newer ones push it out of the list. */
  const [held, setHeld] = useState<RequestEntry | null>(null);
  const [headers, setHeaders] = useState(NO_HEADERS);
  const [note, setNote] = useState<string | null>(null);
  const [awaited, setAwaited] = useState<Awaited | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const origin = useBackendAddress()(backend) ?? `${backend.scheme ?? 'http'}://localhost:${String(backend.configuredPort ?? 80)}`;

  const sends = useMemo(() => matchSends(log.entries, history ?? []), [log.entries, history]);
  const visible = useMemo(() => log.entries.filter((entry) => !wasCleared(entry, cleared) || trafficKey(entry) === asked), [log.entries, cleared, asked]);
  const lastPaused = paused?.at(-1);
  const fresh = lastPaused === undefined ? (paused === null ? 0 : visible.length) : visible.length - 1 - visible.lastIndexOf(lastPaused);
  const listed = useMemo(() => {
    const base = paused === null ? visible : paused.filter((entry) => !wasCleared(entry, cleared) || trafficKey(entry) === asked);
    return held === null || trafficKey(held) !== open || base.includes(held) ? base : [held, ...base];
  }, [paused, visible, cleared, asked, held, open]);
  const applied = useDeferredValue(filters);
  const words = useCallback((entry: RequestEntry) => `${SENT_FROM[sentFrom(entry, sends.get(entry))]} ${responseLabel(entry)}`, [sends]);
  const shown = useMemo(() => filterTraffic(listed, applied, words).reverse(), [listed, applied, words]);
  const hour = useMemo(() => lastHour(visible, now), [visible, now]);

  const openRow = useCallback((key: string | null) => { setOpen(key); }, []);
  const opened = open === null ? undefined : shown.find((entry) => trafficKey(entry) === open);
  if (opened !== undefined && held !== opened) setHeld(opened);
  // The new row of Send again, once it arrives: shown live and unfiltered, open and with the focus (state set while
  // rendering, as React allows for a change that follows from new props or state, so no effect draws the list first).
  const arrived = awaited === null ? undefined : replayRow(visible, awaited.after, awaited.method, awaited.url);
  if (arrived !== undefined) {
    setAwaited(null);
    setPaused(null);
    if (filterTraffic([arrived], filters, words).length === 0) setFilters(NO_TRAFFIC_FILTERS);
    setOpen(trafficKey(arrived));
    setGoTo(trafficKey(arrived));
  }
  const filtered = filters.source !== 'all' || filters.status !== 'all' || filters.text.trim() !== '' || filters.minute !== null;

  const save = useMutation({
    mutationFn: () => api.saveExport(`${backend.name}-requests`, 'har', toHar(shown.slice().reverse(), origin)),
    onSuccess: (path) => {
      if (path !== null) setNote(`Saved ${String(shown.length)} ${shown.length === 1 ? 'request' : 'requests'} to ${path}.`);
    },
  });
  const replay = useMutation({
    mutationFn: async (entry: RequestEntry) => {
      const prepared = replayOf(entry);
      if (!prepared.ok) throw new Error(prepared.reason);
      const after = log.entries.reduce((max, item) => Math.max(max, item.id), 0);
      setAwaited({ after, method: prepared.request.method, url: prepared.request.path });
      return api.tryIt(backend.path, prepared.request);
    },
    onSuccess: () => {
      markUsed('replay');
      void refresh();
    },
    onError: () => {
      setAwaited(null);
    },
  });
  const sendAgain = (event: KeyboardEvent) => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'r') return;
    event.preventDefault();
    if (canSend && opened !== undefined && replayOf(opened).ok && !replay.isPending) replay.mutate(opened);
  };
  const clear = () => {
    const newest = log.entries.at(-1);
    if (newest === undefined || visible.length === 0) return;
    const before = cleared;
    setCleared({ id: newest.id, at: newest.at });
    setAsked(null);
    setPaused(null);
    setOpen(null);
    addToast({
      message: `Cleared ${calls(visible.length)}. History keeps what was sent from here.`,
      undo: { label: 'Undo', onClick: () => { setCleared(before); } },
    });
  };
  const reset = () => {
    setFilters(NO_TRAFFIC_FILTERS);
    // The button goes with the filters.
    search.current?.focus();
  };

  const columns = useMemo<readonly CallColumn<RequestEntry>[]>(
    () => [
      { id: 'time', label: 'Time', cell: (entry) => <time dateTime={new Date(entry.at).toISOString()}>{clockTime(entry.at)}</time> },
      {
        id: 'request',
        label: 'Request',
        main: true,
        cell: (entry) => {
          const problems = problemsOf(entry);
          return (
            <>
              <CallName method={entry.method} path={entry.url} />
              {entry.operation === undefined ? null : <>{' '}<span className="call-quiet">{entry.operation}</span></>}
              {problems === 0 ? null : <>{' '}<span className="call-flag">{problems} {problems === 1 ? 'problem' : 'problems'}</span></>}
            </>
          );
        },
      },
      { id: 'status', label: 'Status', cell: (entry) => <CallStatus status={entry.status} /> },
      { id: 'source', label: 'Source', cell: (entry) => SENT_FROM[sentFrom(entry, sends.get(entry))] },
      { id: 'response', label: 'Response', cell: responseLabel },
      { id: 'duration', label: 'Duration', cell: (entry) => `${String(entry.ms)} ms` },
    ],
    [sends],
  );

  const state = paused !== null ? 'Paused' : log.connected ? 'Live' : 'Connecting…';
  return (
    <div className="calls-place" onKeyDown={sendAgain}>
      <div className="calls-line">
        <p className="call-quiet"><span role="status">{state}</span> · Newest first. Select a row to see its request and response.</p>
        <span className="calls-count">{filtered ? `${shown.length.toLocaleString('en')} of ${calls(listed.length)}` : calls(listed.length)}</span>
        <div className="call-actions">
          <button type="button" className="signal-quiet" onClick={() => { setPaused(paused === null ? visible : null); }}>
            {paused === null ? 'Pause' : fresh > 0 ? `Resume (${String(fresh)} new)` : 'Resume'}
          </button>
          <button type="button" className="signal-quiet" aria-disabled={shown.length === 0 || save.isPending} onClick={() => { if (shown.length > 0 && !save.isPending) save.mutate(); }}>
            Export HAR
          </button>
          <button type="button" aria-disabled={visible.length === 0} onClick={clear}>Clear traffic</button>
        </div>
      </div>
      <LastHourBars hour={hour} minute={filters.minute} onMinute={(minute) => { setFilters({ ...filters, minute }); }} />
      <div className="calls-filters">
        <label className="calls-search">
          <Icon name="search" />
          <input ref={search} type="search" aria-label="Filter by method, path, source, status, header or body" placeholder="Filter by method, path, source or status" value={filters.text} onChange={(event) => { setFilters({ ...filters, text: event.target.value }); }} />
        </label>
        <select aria-label="Status" value={filters.status} onChange={(event) => { setFilters({ ...filters, status: STATUS_GROUPS.find((group) => group === event.target.value) ?? 'all' }); }}>
          {STATUS_GROUPS.map((group) => <option key={group} value={group}>{STATUS_NAMES[group]}</option>)}
        </select>
        <select aria-label="Served by" value={filters.source} onChange={(event) => { setFilters({ ...filters, source: SOURCES.find((source) => source === event.target.value) ?? 'all' }); }}>
          <option value="all">Served by anyone</option>
          {SOURCES.map((source) => <option key={source} value={source}>{SOURCE_NAMES[source]}</option>)}
        </select>
        {filters.minute === null ? null : (
          <button type="button" className="signal-quiet" aria-label={`Show every minute, not only ${clock(filters.minute)}`} onClick={() => { setFilters({ ...filters, minute: null }); search.current?.focus(); }}>
            {clock(filters.minute)} <Glyph name="close" />
          </button>
        )}
        {filtered ? <button type="button" className="signal-quiet" onClick={reset}>Reset filters</button> : null}
      </div>
      {note === null ? null : <p className="ok" role="status">{note}</p>}
      <ErrorNote error={log.error ?? (save.error === null ? null : errorMessage(save.error))} />
      <ErrorNote error={replay.error === null ? null : `Could not send it again: ${errorMessage(replay.error)}`} />
      {log.entries.length === 0 && !log.connected ? (
        <div className="calls-empty">
          <p>Waiting for the calls of this backend.</p>
          <p className="call-quiet">They show here as soon as it answers.</p>
        </div>
      ) : listed.length === 0 ? (
        <div className="calls-empty">
          <p>No calls yet.</p>
          <p className="call-quiet">Use your app with this backend, or send a call from a route.</p>
          <button type="button" onClick={onOpenRoutes}>Open Routes</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="calls-empty">
          <p>No matching calls.</p>
        </div>
      ) : (
        <CallTable
          label="Requests"
          className="calls-traffic"
          rows={shown}
          keyOf={trafficKey}
          columns={columns}
          open={open}
          onOpen={openRow}
          goTo={goTo}
          detailLabel="Request detail"
          detail={(entry) => {
            const route = routeOf(definition.data, entry.method, entry.url);
            return (
              <RequestDetail
                backend={backend.path}
                origin={origin}
                entry={entry}
                from={sentFrom(entry, sends.get(entry))}
                shown={headers}
                onShown={setHeaders}
                onReplay={() => { replay.mutate(entry); }}
                replaying={replay.isPending}
                onOpenRoute={route === undefined ? undefined : () => { onOpenRoute(route.id, definition.data?.endpoints ?? []); }}
                onOpenRequests={onOpenRequests}
              />
            );
          }}
        />
      )}
    </div>
  );
}
