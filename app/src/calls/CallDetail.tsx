import type { ReactNode } from 'react';

import type { RunnerHeader } from '../api/admin-api.gen';
import { statusText, statusTone } from '../mocks/routes';
import { formatBytes } from '../lib/format';
import { JsonText } from '../ui/JsonText';

/** Which headers show. It is kept for the whole place, so the next row opens as the one before it was left. */
export type HeadersShown = Readonly<{ request: boolean; response: boolean }>;
export const NO_HEADERS: HeadersShown = { request: false, response: false };

export type CallSide = Readonly<{
  title: string;
  /** The method and the whole address, which the row can cut. */
  address?: string;
  /** Null when they are not known. */
  headers: readonly RunnerHeader[] | null;
  body: string | null;
  /** Only the start of the body was kept. */
  cut?: boolean;
  /** Stands in for the headers and the body when nothing of them was kept. */
  missing?: string;
}>;

/** A body longer than this shows only its start, so the page stays quick. */
const SHOWN = 100_000;

function Side({ side, name, shown, onShown }: Readonly<{ side: CallSide; name: 'Request' | 'Response'; shown: boolean; onShown: (shown: boolean) => void }>) {
  const { headers, body } = side;
  return (
    <div role="group" aria-label={side.title} className="call-side">
      <h2>{side.title}</h2>
      {side.address === undefined ? null : <code className="call-address">{side.address}</code>}
      {side.missing !== undefined ? (
        <p className="call-quiet">{side.missing}</p>
      ) : (
        <>
          {headers === null ? (
            <p className="call-quiet">The log has no headers for this {name.toLowerCase()}.</p>
          ) : headers.length === 0 ? (
            <p className="call-quiet">No headers.</p>
          ) : (
            <button type="button" className="call-headers" aria-expanded={shown} aria-label={`${name} headers · ${String(headers.length)}`} onClick={() => { onShown(!shown); }}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
              Headers · {headers.length}
            </button>
          )}
          {shown && headers !== null && headers.length > 0 ? (
            <table className="call-pairs" aria-label={`${name} headers`}>
              <tbody>
                {headers.map((header, index) => (
                  <tr key={`${header.name}-${String(index)}`}>
                    <th scope="row">{header.name}</th>
                    <td>{header.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {body === null ? (
            <p className="call-quiet">No body.</p>
          ) : (
            <>
              <pre role="region" aria-label={`${name} body`} tabIndex={0}><JsonText text={body.slice(0, SHOWN)} /></pre>
              {body.length > SHOWN ? <p className="call-quiet">Only the first {formatBytes(SHOWN)} of {formatBytes(body.length)} show here. Copy takes all of it.</p> : null}
              {side.cut === true ? <p className="call-quiet">The log kept only the start of this body.</p> : null}
            </>
          )}
        </>
      )}
    </div>
  );
}

export type CallDetailProps = Readonly<{
  /** Undefined when no response came. */
  status: number | undefined;
  /** What stands beside the status: the source, the time, how long it took. */
  facts: readonly string[];
  actions: ReactNode;
  /** Why this response came, and what was wrong with the request. */
  children?: ReactNode;
  request: CallSide;
  response: CallSide;
  shown: HeadersShown;
  onShown: (shown: HeadersShown) => void;
  /** What Send again leaves out, and what the log hides. */
  notes: readonly string[];
}>;

/** An opened row of Traffic or History (T17.W4): the request and the response side by side, and what can be done with them. */
export function CallDetail({ status, facts, actions, children, request, response, shown, onShown, notes }: CallDetailProps) {
  return (
    <div className="call-opened">
      <div className="call-opened-head">
        <strong className="call-result" data-tone={statusTone(status ?? 0)}>
          {status === undefined ? 'No response' : status === 0 ? 'Closed without a response' : `${String(status)} ${statusText(status)}`.trim()}
        </strong>
        <span className="call-quiet call-facts">{facts.map((fact) => <span key={fact}>{fact}</span>)}</span>
        <div className="call-actions">{actions}</div>
      </div>
      {children}
      <div className="call-pair">
        <Side side={request} name="Request" shown={shown.request} onShown={(next) => { onShown({ ...shown, request: next }); }} />
        <Side side={response} name="Response" shown={shown.response} onShown={(next) => { onShown({ ...shown, response: next }); }} />
      </div>
      {notes.length === 0 ? null : (
        <ul className="call-notes" aria-label="Good to know">
          {notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      )}
    </div>
  );
}
