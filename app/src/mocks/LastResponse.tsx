import { useMutation } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { clockTime } from '../lib/clock';
import type { RunnerHistoryRow } from '../api/admin-api.gen';
import type { EndpointDef, RequestEntry } from '../api/types';
import { BodyText } from '../components/BodyText';
import { ResponsePanel } from '../components/ResponsePanel';
import type { ViewTab } from '../components/ViewTabs';
import { useToast } from '../components/Toast';
import { maskToken } from '../content/users';
import { markUsed } from '../guide/usage';
import { useAdminQuery } from '../hooks/lb';
import { errorMessage } from '../lib/errors';
import { formatBytes } from '../lib/format';
import { matchSends } from '../lib/sends';
import { MenuButton } from '../ui/controls';
import { NORMAL } from './choices';
import { failureOf } from './failure';
import { FileCard } from './FileCard';
import { BUILT_IN_RESPONSES, statusText, statusTone } from './routes';
import { trafficKey } from '../traffic/traffic';
import { byteSize, curlOf, isTextType, MATCHED_WHY, prettyText, scenarioFromResponse, suggestedName, withScenario, type BuiltRequest } from './tryIt';
import type { LastCall, Outcome } from './useCalls';
import { useSaveRoute } from './useSaveRoute';

type Reply = Extract<Outcome, { kind: 'reply' }>;
type View = 'body' | 'headers' | 'request' | 'recent';

/** How many recent requests from the app are listed. */
const RECENT_SHOWN = 5;
const LARGE = 1_000_000;
const WORDS = { title: 'Last response', empty: 'Send a request to inspect the result.', busy: 'Sending…', cancel: 'Cancel' };
const DRAFT_HEADER = 'x-mockrain-draft';
const cut = (shown: string, all: string) => `This body is large, so only the first ${formatBytes(Number(shown))} of ${formatBytes(Number(all))} show here. Copy takes all of it.`;

/** A name as the person knows it: a response of the route keeps its own, a built-in has the one in Active response. */
const responseName = (endpoint: EndpointDef, name: string): string =>
  endpoint.scenarios?.[name] === undefined ? (BUILT_IN_RESPONSES[name]?.label ?? name) : name;
function sourceOf(endpoint: EndpointDef, outcome: Exclude<Outcome, { kind: 'cancelled' }>): string {
  const from = outcome.source === 'draft' ? 'Draft' : 'Route';
  const { entry } = outcome;
  const name = outcome.name ?? (entry?.matchedBy === undefined ? undefined : entry.matchedBy === 'normal' || entry.scenario === undefined ? null : entry.scenario);
  return name === undefined ? from : `${from} · ${name === null ? 'Normal' : responseName(endpoint, name)}`;
}

/** A header as it may be shown: a token is never on the screen as a whole. */
const shownValue = (name: string, value: string): string =>
  name.toLowerCase() !== 'authorization' ? value : value.replace(/\S+$/, (token) => maskToken(token));

function Pairs({ label, rows }: { label: string; rows: readonly (readonly [string, string])[] }) {
  return (
    <table className="mocks-table" aria-label={label}>
      <tbody>
        {rows.map(([name, value], index) => (
          <tr key={index}>
            <td className="k">{name}</td>
            <td className="v">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Sent({ built, origin }: { built: BuiltRequest; origin: string }) {
  const headers = built.allHeaders.filter(([name]) => name.toLowerCase() !== DRAFT_HEADER && !built.leftOut.includes(name));
  const { body } = built.request;
  return (
    <div className="mocks-sent">
      <p className="mocks-mono mocks-sent-line">{built.request.method} {origin.replace(/\/+$/, '')}{built.request.path}</p>
      {headers.length === 0 ? <p className="mocks-muted">No headers were sent.</p> : <Pairs label="Request headers" rows={headers.map(([name, value]) => [name, shownValue(name, value)] as const)} />}
      {built.leftOut.length === 0 ? null : <p className="mocks-muted">{built.leftOut.join(', ')} {built.leftOut.length === 1 ? 'was' : 'were'} left out, because Send cannot set {built.leftOut.length === 1 ? 'it' : 'them'}. Copy as cURL keeps every header.</p>}
      {typeof body !== 'string' ? <p className="mocks-muted">No body was sent.</p> : <BodyText label="Sent body" text={body} language="plaintext" cut={cut} />}
    </div>
  );
}

function Recent({ entries, own, error }: { entries: readonly RequestEntry[]; own: ReadonlySet<number>; error: string | null }) {
  if (error !== null) return <p className="md-response-note">The request log could not be read: {error}</p>;
  if (entries.length === 0) return <p className="md-response-note">Your app has not called this route since the backend started.</p>;
  return (
    <table className="mocks-table" aria-label="Recent from your app">
      <thead>
        <tr>{['Time', 'Path', 'Status', 'Took'].map((title) => <th scope="col" key={title}>{title}</th>)}</tr>
      </thead>
      <tbody>
        {entries.map((item) => (
          <tr key={item.id}>
            <td className="v"><time dateTime={new Date(item.at).toISOString()}>{clockTime(item.at)}</time></td>
            <td className="v">{item.url}{own.has(item.id) ? <span className="mocks-own">Sent from here</span> : null}</td>
            <td><span className={`mocks-status ${statusTone(item.status)}`}>{item.status === 0 ? 'closed' : item.status}</span></td>
            <td className="v">{item.ms} ms</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Body({ outcome }: { outcome: Reply }) {
  const { body, contentType, file } = outcome.reply;
  const large = body.length > LARGE;
  // Reading and writing JSON again takes long for a large body, so that one stays as it came.
  const text = useMemo(() => (large ? body : prettyText(body)), [large, body]);
  const json = /json/i.test(contentType ?? '') || (contentType === null && text !== body);
  if (file !== undefined && file.size > 0) {
    return (
      <>
        <div className="mocks-file-last"><FileCard file={{ ...file, contentType }} alt={file.name ?? 'The image of this response'} /></div>
        {body !== '' && file.base64 === undefined ? <BodyText label="Response body" text={body} language="plaintext" cut={cut} /> : null}
      </>
    );
  }
  if (body === '') return <p className="md-response-note">This response has no body.</p>;
  if (!isTextType(contentType)) {
    const size = Number(outcome.entry?.res.headers?.['content-length']);
    return <p className="md-response-note">This is not text: {contentType}{size > 0 ? `, ${formatBytes(size)}` : ''}. Open the address in a browser to see it.</p>;
  }
  return <BodyText label="Response body" text={text} language={json ? 'json' : 'plaintext'} cut={cut} />;
}

function Headers({ entry }: { entry: RequestEntry | undefined }) {
  const rows = Object.entries(entry?.res.headers ?? {});
  if (entry === undefined) return <p className="md-response-note">The engine's request log has no record of this request, so the response headers are not known.</p>;
  return rows.length === 0 ? <p className="md-response-note">This response has no headers of its own.</p> : <Pairs label="Response headers" rows={rows} />;
}

/** Why this response came, when it is not the normal one of the route. */
function Why({ endpoint, outcome, onOpenView }: { endpoint: EndpointDef; outcome: Reply; onOpenView: LastResponseProps['onOpenView'] }) {
  const { entry, built, source } = outcome;
  if (entry === undefined || source === 'draft' || entry.matchedBy === 'normal') return null;
  const sent = entry.scenario === undefined || entry.scenario === 'normal' ? NORMAL : entry.scenario;
  const link = (text: string, view: 'mock' | 'headers', response?: string) => <button type="button" className="mocks-link" onClick={() => { onOpenView(view, response); }}>{text}</button>;
  // A call that the backend refused before it reached a route has no match either, and its body says why.
  const signedIn = built.allHeaders.some(([name]) => name.toLowerCase() === 'authorization');
  const refused = entry.matchedBy === undefined && entry.status !== 404;
  if (refused && (entry.status !== 401 || signedIn)) return null;
  return (
    <p className="mocks-try-banner">
      {refused ? (
        <>
          <span>This route needs a sign-in, and the call has none.</span>
          {link('Choose a user in Headers', 'headers')}
        </>
      ) : entry.matchedBy === undefined ? (
        <span>No route of this backend matched {built.request.method} {built.path}.</span>
      ) : (
        <>
          <span><b>{sent === NORMAL ? 'Normal' : responseName(endpoint, sent)}</b> was sent, because {MATCHED_WHY[entry.matchedBy]}.</span>
          {link('Open Mock response', 'mock', sent)}
        </>
      )}
    </p>
  );
}

function SaveAs({ backend, endpoint, outcome, onDone, onSaved }: { backend: string; endpoint: EndpointDef; outcome: Reply; onDone: () => void; onSaved: () => Promise<void> }) {
  const saveRoute = useSaveRoute(backend, endpoint.id);
  const { addToast } = useToast();
  const names = Object.keys(endpoint.scenarios ?? {});
  const [name, setName] = useState(() => suggestedName(outcome.reply.status, outcome.entry, names));
  const save = useMutation({
    mutationFn: async () => {
      await saveRoute((route) => {
        const made = scenarioFromResponse(outcome.reply, outcome.entry, name, Object.keys(route.scenarios ?? {}));
        if ('error' in made) throw new Error(made.error);
        return withScenario(route, name, made.scenario);
      });
    },
    onSuccess: async () => {
      markUsed('save-as-scenario');
      onDone();
      await onSaved();
      addToast({ message: `Saved the response "${name.trim()}" of ${endpoint.method} ${endpoint.path}.` });
    },
  });
  return (
    <form className="mocks-try-save" aria-label="Save as response" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
      <label className="mocks-field grow">
        <span className="mocks-muted">Name of the response</span>
        <input value={name} autoFocus onChange={(event) => { setName(event.target.value); }} />
      </label>
      <button type="button" onClick={onDone}>Cancel</button>
      <button type="submit" className="primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
      <p className="mocks-muted">Saves this status, body and headers as a new response of the route. Choose it in Active response, and your app gets it.</p>
      {save.error === null ? null : <p className="mocks-error" role="alert">{errorMessage(save.error)}</p>}
    </form>
  );
}

export interface LastResponseProps {
  backend: string;
  endpoint: EndpointDef;
  origin: string;
  last: LastCall | null;
  /** The requests to this route in the engine's log. */
  recent: readonly RequestEntry[];
  logError: string | null;
  canWrite: boolean;
  onCancel: () => void;
  onSaved: () => Promise<void>;
  /** Opens a view of the route: one of its responses, or the headers of the call. */
  onOpenView: (view: 'mock' | 'headers', response?: string) => void;
  /** Opens the request in Traffic, by its key. */
  onOpenTraffic?: (entry: string) => void;
}

/** What the last call of this route got, from Send or from a test of a response (T17.W3b). */
export function LastResponse({ backend, endpoint, origin, last, recent, logError, canWrite, onCancel, onSaved, onOpenView, onOpenTraffic }: LastResponseProps) {
  const { addToast } = useToast();
  const [picked, setPicked] = useState<View>('body');
  /** The run whose response is being saved. Another call closes the form. */
  const [naming, setNaming] = useState<number | null>(null);
  const outcome = last?.outcome ?? null;
  const reply = outcome?.kind === 'reply' ? outcome : null;
  const built = outcome === null || outcome.kind === 'cancelled' ? undefined : outcome.built;
  /** The sends of this tab are known at once. The ones from before a reload, or from another window, are in the history. */
  const history = useAdminQuery<RunnerHistoryRow[]>(backend, '/runner/history', { enabled: recent.length > 0 });
  const own = useMemo(() => new Set([...(last?.ownIds ?? []), ...[...matchSends(recent, history.data ?? []).keys()].map((entry) => entry.id)]), [last?.ownIds, recent, history.data]);
  const fromApp = recent.filter((entry) => !own.has(entry.id)).slice(-RECENT_SHOWN);
  const oldest = fromApp[0]?.id ?? Number.POSITIVE_INFINITY;
  const listed = [...fromApp, ...recent.filter((entry) => own.has(entry.id) && entry.id > oldest).slice(-RECENT_SHOWN)].sort((a, b) => b.id - a.id);

  const tabs: ViewTab[] = [
    ...(reply === null ? [] : [{ id: 'body', title: 'Body' }, { id: 'headers', title: 'Headers', count: Object.keys(reply.entry?.res.headers ?? {}).length }]),
    ...(built === undefined ? [] : [{ id: 'request', title: 'Request' }]),
    ...(outcome === null && fromApp.length === 0 ? [] : [{ id: 'recent', title: 'From your app', count: fromApp.length }]),
  ];
  const active = tabs.some((tab) => tab.id === picked) ? picked : (tabs[0]?.id ?? 'body');
  const copy = (text: string, done: string) => {
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(() => { addToast({ message: done }); })
      .catch((error: unknown) => { addToast({ message: errorMessage(error), tone: 'error' }); });
  };
  const readable = reply !== null && reply.reply.body !== '' && isTextType(reply.reply.contentType);
  const failure = outcome?.kind === 'failed' ? failureOf(outcome.error) : outcome?.kind === 'cancelled' ? { title: 'Cancelled', text: 'The backend may have got the request already.' } : undefined;
  return (
    <ResponsePanel
      words={WORDS}
      busy={last?.running === true}
      onCancel={onCancel}
      {...(reply === null
        ? {}
        : {
            status: { text: `${String(reply.reply.status)} ${statusText(reply.reply.status)}`.trim(), tone: statusTone(reply.reply.status) },
            facts: [`${String(reply.reply.ms)} ms`, ...(reply.reply.file !== undefined ? [formatBytes(reply.reply.file.size)] : isTextType(reply.reply.contentType) ? [formatBytes(byteSize(reply.reply.body))] : [])],
          })}
      source={outcome === null || outcome.kind === 'cancelled' ? undefined : sourceOf(endpoint, outcome)}
      failure={failure}
      actions={
        built === undefined ? null : (
          <>
            {readable ? <button type="button" className="ghost" aria-label="Copy the response body" onClick={() => { copy(reply.reply.body.length > LARGE ? reply.reply.body : prettyText(reply.reply.body), 'Copied the response body.'); }}>Copy</button> : null}
            {onOpenTraffic === undefined || reply === null ? null : (
              <button type="button" className="ghost" disabled={reply.entry === undefined} title={reply.entry === undefined ? "The engine's request log has no record of this request." : undefined} onClick={() => { if (reply.entry !== undefined) onOpenTraffic(trafficKey(reply.entry)); }}>
                Open in Traffic
              </button>
            )}
            <MenuButton
              label="More for this response"
              className="ghost"
              items={[{ id: 'curl', label: 'Copy as cURL' }, ...(canWrite && reply !== null && reply.reply.file === undefined ? [{ id: 'save', label: 'Save as response…' }] : [])]}
              onSelect={(id) => {
                if (id === 'curl') copy(curlOf(built, origin), 'Copied the cURL command.');
                else setNaming(last?.run ?? null);
              }}
            >
              More
            </MenuButton>
          </>
        )
      }
      note={
        reply === null ? null : (
          <>
            {naming !== null && naming === last?.run ? <SaveAs key={naming} backend={backend} endpoint={endpoint} outcome={reply} onDone={() => { setNaming(null); }} onSaved={onSaved} /> : null}
            <Why endpoint={endpoint} outcome={reply} onOpenView={onOpenView} />
          </>
        )
      }
      views={
        tabs.length === 0
          ? undefined
          : {
              id: 'mocks-response',
              label: 'Response views',
              tabs,
              active,
              onActivate: (id) => { setPicked(id as View); },
              words: { more: 'More views', unsaved: '' },
              children: (id) =>
                id === 'body' && reply !== null ? <Body outcome={reply} /> : id === 'headers' && reply !== null ? <Headers entry={reply.entry} /> : id === 'request' && built !== undefined ? <Sent built={built} origin={origin} /> : <Recent entries={listed} own={own} error={logError} />,
            }
      }
    />
  );
}
