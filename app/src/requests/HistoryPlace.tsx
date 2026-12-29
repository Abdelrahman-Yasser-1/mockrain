import { useInitialItem, usePageItem } from '../yard/browserHistory';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { GeneratedCode, RunnerHeader, RunnerHistoryRow } from '../api/admin-api.gen';
import { adminSend } from '../api/client';
import { useApi } from '../api/context';
import { atLeast } from '../api/team';
import type { Definition, EndpointDef, RequestEntry } from '../api/types';
import { CallDetail, NO_HEADERS, type CallSide } from '../calls/CallDetail';
import { responseLabel, routeOf, SENT_FROM } from '../calls/calls';
import { labelOf } from '../mocks/choices';
import { CallTable, type CallColumn } from '../calls/CallTable';
import { useEverySend, EVERY_SEND } from '../calls/history';
import { CallName, CallStatus, useCopy } from '../calls/parts';
import { SaveResponse, saveNotes } from '../calls/SaveResponse';
import { useToast } from '../components';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAdminQuery } from '../hooks/lb';
import { useRole } from '../hooks/team';
import { useRequestLog } from '../hooks/useRequestLog';
import { errorMessage } from '../lib/errors';
import { matchSends } from '../lib/sends';
import { headerList, prettyBody } from '../traffic/detail';
import { ErrorNote } from '../ui/bits';
import { Skeleton } from '../ui/Skeleton';
import { Icon } from '../yard/Icon';

import { bodyText, EMPTY_FILTER, filterHistory, historyChoices, NO_ENVIRONMENT, sentAt, STATUS_FILTERS, type HistoryFilter } from './history';
import { formatSize, type HandedEntry } from './model';
import { ReadFailed } from '../ui/ReadFailed';

const HIDDEN = '[REDACTED]';
const BASE = '{{baseUrl}}';
const keyOf = (row: RunnerHistoryRow): string => row.id;
const requests = (count: number): string => `${count.toLocaleString('en')} ${count === 1 ? 'request' : 'requests'}`;
/** The address of a send as its row shows it: a path for this backend, and the whole address for another server. */
const shownUrl = (url: string): string => (url.startsWith(BASE) ? url.slice(BASE.length) || '/' : url);
/** The body that was sent, with JSON laid out as the response beside it is. */
function sentBody(request: RunnerHistoryRow['request']): string | null {
  const text = bodyText(request);
  if (text === '') return null;
  if (request.body?.kind !== 'json') return text;
  try {
    return prettyBody(JSON.parse(text));
  } catch {
    return text;
  }
}
const isHidden = (header: RunnerHeader): boolean => header.value.includes(HIDDEN);

const columns: readonly CallColumn<RunnerHistoryRow>[] = [
  { id: 'time', label: 'Time', cell: (row) => <time dateTime={row.at} title={new Date(row.at).toLocaleString()}>{sentAt(row.at)}</time> },
  { id: 'request', label: 'Request', main: true, cell: (row) => <CallName method={row.request.method} path={shownUrl(row.request.url)} /> },
  { id: 'source', label: 'Source', cell: (row) => SENT_FROM[row.source] },
  { id: 'status', label: 'Status', cell: (row) => <CallStatus status={row.status} /> },
];

export type HistoryPlaceProps = Readonly<{
  backend: string;
  /** Opens a send in Requests, or saves it there. */
  onOpen: (handed: HandedEntry) => void;
  /** Opens a route by its id, without sending it. */
  onOpenRoute: (id: string, endpoints: readonly EndpointDef[]) => void;
  onOpenRoutes: () => void;
}>;

/**
 * History (T17.W4): every request a person sent from this app, with the place it was sent from. The engine keeps no
 * headers and no body of a response, so a row has them only while the log of the engine still holds the call.
 */
export function HistoryPlace({ backend, onOpen, onOpenRoute, onOpenRoutes }: HistoryPlaceProps) {
  const api = useApi();
  const { addToast } = useToast();
  const copy = useCopy();
  const canWrite = atLeast(useRole(), 'editor');
  const log = useRequestLog(backend);
  const { rows, error, refresh } = useEverySend(backend, log.entries.at(-1)?.at);
  const definition = useAdminQuery<Definition>(backend, '/definition');
  const [filter, setFilter] = useState<HistoryFilter>(EMPTY_FILTER);
  const restored = useInitialItem();
  const [open, setOpen] = useState<string | null>(restored || null);
  usePageItem(rows === undefined ? undefined : rows.some(row => row.id === open) ? open ?? '' : '');
  const [goTo, setGoTo] = useState<string | null>(null);
  const [headers, setHeaders] = useState(NO_HEADERS);
  const [clearing, setClearing] = useState(false);
  /** The rows there were before Send again, so that its new row is found. */
  const [awaited, setAwaited] = useState<Readonly<{ known: ReadonlySet<string>; url: string }> | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const place = useRef<HTMLDivElement>(null);

  const logged = useMemo(() => {
    const found = new Map<string, RequestEntry>();
    for (const [entry, row] of matchSends(log.entries, rows ?? [])) found.set(row.id, entry);
    return found;
  }, [log.entries, rows]);
  const words = useCallback((row: RunnerHistoryRow) => `${row.request.method} ${SENT_FROM[row.source]} ${String(row.status ?? '')} ${row.response === undefined ? '' : labelOf(row.response)}`, []);
  const shown = useMemo(() => filterHistory(rows ?? [], filter, words), [rows, filter, words]);
  const choices = useMemo(() => historyChoices(rows ?? []), [rows]);
  const filtered = filter.text.trim() !== '' || filter.method !== '' || filter.status !== 'any' || filter.environment !== '';
  const set = (change: Partial<HistoryFilter>) => { setFilter({ ...filter, ...change }); };

  // The new row of Send again: shown, open and with the focus. State set while rendering, as React allows for this.
  const arrived = awaited === null ? undefined : rows?.find((row) => row.source === 'request' && row.request.url === awaited.url && !awaited.known.has(row.id));
  if (arrived !== undefined) {
    setAwaited(null);
    if (filterHistory([arrived], filter, words).length === 0) setFilter(EMPTY_FILTER);
    setOpen(arrived.id);
    setGoTo(arrived.id);
  }

  const again = useMutation({
    mutationFn: async (row: RunnerHistoryRow) => {
      setAwaited({ known: new Set((rows ?? []).map(keyOf)), url: row.request.url });
      const request = { ...row.request, headers: row.request.headers.filter((header) => !isHidden(header)) };
      await adminSend(api, backend, 'POST', '/runner/send', { request, ...(row.environment === undefined ? {} : { environment: row.environment }) });
    },
    // A send that found no server is in the history too.
    onSettled: () => refresh(),
  });
  const clear = useMutation({
    mutationFn: () => adminSend(api, backend, 'DELETE', EVERY_SEND),
    onSuccess: async () => {
      setOpen(null);
      await refresh();
      addToast({ message: 'Cleared the history.' });
    },
  });
  // A person who opens another row does not want the new one to take the focus.
  const openRow = useCallback((id: string | null) => { setAwaited(null); setOpen(id); }, []);
  const isEmpty = rows?.length === 0;
  const wasEmpty = useRef(isEmpty);
  useEffect(() => {
    // Clear history goes with the last row, and the focus must not go with it.
    if (isEmpty && !wasEmpty.current && (document.activeElement === null || document.activeElement === document.body)) place.current?.querySelector<HTMLElement>('.calls-empty button')?.focus();
    wasEmpty.current = isEmpty;
  }, [isEmpty]);

  if (rows === undefined) return error === null ? <Skeleton label="Reading the history" variant="table" /> : <ReadFailed what="The history" error={error} retry={refresh} />;

  const detail = (row: RunnerHistoryRow) => {
    const entry = logged.get(row.id);
    const url = row.request.url.startsWith(BASE) ? shownUrl(row.request.url) : entry?.url;
    const route = url === undefined ? undefined : routeOf(definition.data, row.request.method, url);
    const body = sentBody(row.request);
    const responseBody = entry === undefined ? null : prettyBody(entry.res.body);
    const left = row.request.headers.filter(isHidden).map((header) => header.name);
    const sendable = canWrite && row.bodyLeftOut !== true;
    const notes = [
      ...(row.bodyLeftOut === true ? ['The body was too large to keep, so it cannot be sent again.'] : []),
      ...(sendable && left.length > 0 ? [`Send again leaves out ${left.join(', ')}, because the history hides its value.`] : []),
      ...(sendable && (body?.includes(HIDDEN) === true || row.request.url.includes(HIDDEN)) ? ['Values that the history hides are sent as [REDACTED].'] : []),
      ...(sendable && row.source === 'draft' ? ['This was a test of a draft. Send again gets the response that is active now.'] : []),
      ...(canWrite && entry !== undefined ? saveNotes(entry) : []),
    ];
    const response: CallSide = {
      title: entry !== undefined ? `Response · ${responseLabel(entry)}` : row.response === undefined ? 'Response' : `Response · ${labelOf(row.response)}`,
      headers: entry?.res.headers === undefined ? null : headerList(entry.res.headers),
      body: responseBody,
      cut: entry?.res.truncated === true,
      ...(row.error !== undefined ? { missing: row.error } : entry === undefined ? { missing: 'History does not keep the headers and the body of a response.' } : {}),
    };
    return (
      <CallDetail
        status={row.status}
        facts={[
          SENT_FROM[row.source],
          new Date(row.at).toLocaleString(),
          ...(row.totalMs === undefined ? [] : [`${String(row.totalMs)} ms`]),
          ...(row.size === undefined ? [] : [formatSize(row.size)]),
          row.environment === undefined ? 'No environment' : `Environment ${row.environment}`,
        ]}
        shown={headers}
        onShown={setHeaders}
        notes={notes}
        request={{ title: 'Request', address: `${row.request.method} ${shownUrl(row.request.url)}`, headers: row.request.headers, body }}
        response={response}
        actions={
          <>
            {route === undefined ? null : <button type="button" className="primary" onClick={() => { onOpenRoute(route.id, definition.data?.endpoints ?? []); }}>Open route</button>}
            {sendable ? (
              <button type="button" aria-disabled={again.isPending} onClick={() => { if (!again.isPending) again.mutate(row); }}>
                {again.isPending ? 'Sending…' : 'Send again'}
              </button>
            ) : null}
            {responseBody === null ? null : <button type="button" onClick={() => { copy(responseBody, 'Copied the response.'); }}>Copy response</button>}
            {canWrite && entry !== undefined ? <SaveResponse backend={backend} entry={entry} /> : null}
            <button
              type="button"
              onClick={() => { copy(adminSend<GeneratedCode>(api, backend, 'POST', '/runner/code', { request: row.request, target: 'curl' }).then(({ code }) => code), 'Copied the cURL command.'); }}
            >
              Copy as cURL
            </button>
            <button type="button" onClick={() => { onOpen({ entry: row, save: false }); }}>Open in Requests</button>
            {canWrite ? <button type="button" onClick={() => { onOpen({ entry: row, save: true }); }}>Save as request</button> : null}
          </>
        }
      />
    );
  };

  return (
    <div className="calls-place" ref={place}>
      {/* The page has its heading for screen readers already. */}
      <div className="calls-title"><span aria-hidden="true">History</span></div>
      <div className="calls-line">
        <p className="call-quiet">
          {api.team === null ? 'Requests sent from this app, with tests of drafts. Clearing Traffic keeps them.' : 'A team server does not keep what is sent from Requests.'}
        </p>
        <span className="calls-count">{filtered ? `${shown.length.toLocaleString('en')} of ${requests(rows.length)}` : requests(rows.length)}</span>
        {canWrite && rows.length > 0 ? <div className="call-actions"><button type="button" onClick={() => { setClearing(true); }}>Clear history…</button></div> : null}
      </div>
      {rows.length === 0 ? null : (
        <div className="calls-filters">
          <label className="calls-search">
            <Icon name="search" />
            <input ref={search} type="search" aria-label="Filter by method, path, source, status or body" placeholder="Filter by method, path, source or status" value={filter.text} onChange={(event) => { set({ text: event.target.value }); }} />
          </label>
          <select aria-label="Status" value={filter.status} onChange={(event) => { set({ status: STATUS_FILTERS.find(({ id }) => id === event.target.value)?.id ?? 'any' }); }}>
            {STATUS_FILTERS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          {choices.methods.length < 2 && filter.method === '' ? null : (
            <select aria-label="Method" value={filter.method} onChange={(event) => { set({ method: event.target.value }); }}>
              <option value="">Any method</option>
              {choices.methods.map((method) => <option key={method} value={method}>{method}</option>)}
            </select>
          )}
          {choices.environments.length + (choices.withoutEnvironment ? 1 : 0) < 2 && filter.environment === '' ? null : (
            <select aria-label="Environment" value={filter.environment} onChange={(event) => { set({ environment: event.target.value }); }}>
              <option value="">Any environment</option>
              {choices.environments.map((name) => <option key={name} value={name}>{name}</option>)}
              {choices.withoutEnvironment ? <option value={NO_ENVIRONMENT}>No environment</option> : null}
            </select>
          )}
          {filtered ? <button type="button" className="signal-quiet" onClick={() => { setFilter(EMPTY_FILTER); search.current?.focus(); }}>Reset filters</button> : null}
        </div>
      )}
      <ErrorNote error={again.error === null ? null : `Could not send it again: ${errorMessage(again.error)}`} />
      <ErrorNote error={clear.error === null ? null : `Could not clear the history: ${errorMessage(clear.error)}`} />
      {rows.length === 0 ? (
        <div className="calls-empty">
          <p>Nothing sent yet.</p>
          <p className="call-quiet">Send a call from a route or from Requests, and it shows here.</p>
          <button type="button" onClick={onOpenRoutes}>Open Routes</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="calls-empty"><p>No matching requests.</p></div>
      ) : (
        <CallTable label="Sent requests" className="calls-history" rows={shown} keyOf={keyOf} columns={columns} open={open} onOpen={openRow} goTo={goTo} detailLabel="Sent request" detail={detail} />
      )}
      <ConfirmDialog
        open={clearing}
        title="Clear history?"
        description={`This removes ${requests(rows.length)} kept for this backend. Saved requests and environments stay.`}
        confirmLabel="Clear history"
        cancelLabel="Cancel"
        danger
        onConfirm={() => { setClearing(false); clear.mutate(); }}
        onCancel={() => { setClearing(false); }}
      />
    </div>
  );
}
