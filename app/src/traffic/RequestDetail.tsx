import { clockTime } from '../lib/clock';
import { atLeast } from '../api/team';
import type { RequestEntry } from '../api/types';
import { CallDetail, type HeadersShown } from '../calls/CallDetail';
import { responseLabel, senderOf, SENT_FROM, type SentFrom } from '../calls/calls';
import { useCopy } from '../calls/parts';
import { saveNotes, SaveResponse } from '../calls/SaveResponse';
import { shortcutLabel } from '../commands/registry';
import { useRole } from '../hooks/team';
import { curlOfEntry, headerList, holdsHidden, matchedLine, networkLines, prettyBody, replayOf, runnerRequestOf } from './detail';
import { openInRequests } from './openInRequests';

export const REPLAY_SHORTCUT = { key: 'r' } as const;

/** What was wrong with the request: the headers it left out and where it does not match the rules of the route. */
export const problemsOf = (entry: RequestEntry): number => (entry.missingHeaders?.length ?? 0) + (entry.requestIssues?.length ?? 0);

function Problems({ entry }: Readonly<{ entry: RequestEntry }>) {
  const { missingHeaders = [], requestIssues = [] } = entry;
  // Only a route has rules, so a call that reached none says nothing.
  if (problemsOf(entry) === 0) return entry.matchedBy === undefined ? null : <p className="call-quiet">The request met the rules of the route.</p>;
  return (
    <div role="group" aria-label="Did not match the rules" className="call-problems">
      <strong>Did not match the rules</strong>
      <ul>
        {missingHeaders.length === 0 ? null : <li>Missing required {missingHeaders.length === 1 ? 'header' : 'headers'}: {missingHeaders.join(', ')}.</li>}
        {requestIssues.map((issue) => <li key={`${issue.path} ${issue.message}`}><code>{issue.path}</code>: {issue.message}</li>)}
      </ul>
      {requestIssues.length === 0 || entry.status === 400 || entry.status === 422 ? null : <p className="call-quiet">The route sent its response anyway. Rules of the route can refuse such a request.</p>}
    </div>
  );
}

export type RequestDetailProps = Readonly<{
  backend: string;
  /** The address of the backend, for a cURL command. */
  origin: string;
  entry: RequestEntry;
  from: SentFrom;
  shown: HeadersShown;
  onShown: (shown: HeadersShown) => void;
  /** Sends the request again through the backend. */
  onReplay: () => void;
  replaying: boolean;
  /** Opens the route that this call reached. Absent when no route has its method and path. */
  onOpenRoute?: (() => void) | undefined;
  /** Goes to the Requests place once the request is open there. Absent where Requests cannot be opened. */
  onOpenRequests?: (() => void) | undefined;
}>;

/**
 * An opened call of Traffic (T17.W4): why this response was sent, what did not match the rules, and the request and the
 * response side by side, with Open route, Send again, Copy response, Copy as cURL, Save as response and Open in Requests.
 */
export function RequestDetail({ backend, origin, entry, from, shown, onShown, onReplay, replaying, onOpenRoute, onOpenRequests }: RequestDetailProps) {
  const copy = useCopy();
  /** Sending and saving need the editor role. */
  const canWrite = atLeast(useRole(), 'editor');
  const replay = replayOf(entry);
  const runnerRequest = runnerRequestOf(entry);
  const curl = curlOfEntry(entry, origin);
  const responseBody = prettyBody(entry.res.body);
  const sender = senderOf(entry.req.headers);

  const notes = [
    ...(replay.ok ? [] : [replay.reason]),
    ...(canWrite && replay.ok && replay.hidden.length > 0 ? [`Send again leaves out ${replay.hidden.join(', ')}, because the log hides its value.`] : []),
    ...(canWrite && replay.ok && replay.unsent.length > 0 ? [`Send again leaves out ${replay.unsent.join(', ')}, because the app cannot set ${replay.unsent.length === 1 ? 'it' : 'them'}. Copy as cURL keeps ${replay.unsent.length === 1 ? 'it' : 'them'}.`] : []),
    ...(canWrite && replay.ok && holdsHidden(entry.req.body) ? ['Body fields that the log hides are sent as [REDACTED].'] : []),
    ...(canWrite ? saveNotes(entry) : []),
    'Passwords, tokens and similar values are hidden before they reach this page.',
  ];

  return (
    <CallDetail
      status={entry.status}
      facts={[SENT_FROM[from], ...(sender === null ? [] : [sender]), clockTime(entry.at), `${String(entry.ms)} ms`]}
      shown={shown}
      onShown={onShown}
      notes={notes}
      request={{ title: 'Request', address: `${entry.method} ${entry.url}`, headers: headerList(entry.req.headers), body: prettyBody(entry.req.body), cut: entry.req.truncated === true }}
      response={{
        title: `Response · ${responseLabel(entry)}`,
        headers: entry.res.headers === undefined ? null : headerList(entry.res.headers),
        body: responseBody,
        cut: entry.res.truncated === true,
      }}
      actions={
        <>
          {onOpenRoute === undefined ? null : <button type="button" className="primary" onClick={onOpenRoute}>Open route</button>}
          {canWrite && replay.ok ? (
            <button type="button" aria-disabled={replaying} aria-keyshortcuts="Meta+R Control+R" onClick={() => { if (!replaying) onReplay(); }}>
              {replaying ? 'Sending…' : 'Send again'} <kbd aria-hidden="true">{shortcutLabel(REPLAY_SHORTCUT)}</kbd>
            </button>
          ) : null}
          {canWrite ? <SaveResponse backend={backend} entry={entry} /> : null}
          {responseBody === null ? null : <button type="button" onClick={() => { copy(responseBody, 'Copied the response.'); }}>Copy response</button>}
          {curl === null ? null : <button type="button" onClick={() => { copy(curl, 'Copied the cURL command.'); }}>Copy as cURL</button>}
          {onOpenRequests === undefined || runnerRequest === null ? null : (
            <button
              type="button"
              onClick={() => {
                openInRequests(backend, runnerRequest);
                onOpenRequests();
              }}
            >
              Open in Requests
            </button>
          )}
        </>
      }
    >
      <Problems entry={entry} />
      <p className="call-why">{[matchedLine(entry), ...networkLines(entry.network)].join(' ')}</p>
    </CallDetail>
  );
}
