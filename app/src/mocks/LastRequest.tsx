import type { EndpointDef, RequestEntry } from '../api/types';
import { violationsOf } from './checks';

export type Area = 'headers' | 'query' | 'params' | 'body';
const WORDS: Record<string, string> = { headers: 'Header', query: 'Query param', params: 'Path param', body: 'Body field' };
/** `body.card.number` as its part of the request and its name there. */
const placeOf = (path: string): readonly [area: string, name: string] => {
  const [area = '', ...rest] = path.split('.');
  return [area, rest.join('.')];
};
export interface Problem { path: string; message: string }

/** What a request got wrong, as the engine noted it or said it in its response, with a missing sign-in. */
export function problemsIn(entry: RequestEntry, endpoint: EndpointDef): Problem[] {
  const signedIn = Object.keys(entry.req.headers ?? {}).some((name) => name.toLowerCase() === 'authorization');
  const found = violationsOf(entry).map(({ path, problem }) => ({ path, message: problem }));
  return endpoint.auth === 'bearer' && entry.status === 401 && !signedIn ? [{ path: 'headers.Authorization', message: 'This route needs a sign-in.' }, ...found] : found;
}
/** The problems of one part, by the first name in it, to show beside its row. */
export const wrongIn = (problems: readonly Problem[], area: Area): ReadonlyMap<string, string> =>
  new Map(problems.flatMap(({ path, message }): [string, string][] => { const [where, name] = placeOf(path); return where === area && name !== '' ? [[area === 'body' ? (name.split('.')[0] ?? name) : name, message]] : []; }));

/** The last request to this route against its rules (T17.W3c). */
export function LastRequest({ entry, problems }: { entry: RequestEntry | undefined; problems: readonly Problem[] }) {
  const status = entry === undefined || entry.status === 0 ? '' : String(entry.status);
  const refused = entry !== undefined && [400, 401, 422].includes(entry.status);
  return (
    <section className="mocks-last-request" aria-label="The last request" data-wrong={problems.length > 0}>
      {entry === undefined ? (
        <p>No request yet. Send the route, or call it from your app, and this says what was wrong or missing.</p>
      ) : problems.length === 0 ? (
        <p>The last request, <span className="mocks-mono">{entry.method} {entry.url}</span>, had everything that this route asks for.</p>
      ) : (
        <>
          <p>The last request, <span className="mocks-mono">{entry.method} {entry.url}</span>, had {problems.length === 1 ? 'one problem' : `${String(problems.length)} problems`}:</p>
          <ul>
            {problems.map(({ path, message }, index) => {
              const [area, name] = placeOf(path);
              return <li key={index}><b>{name === '' ? 'Body' : `${WORDS[area] ?? area} ${name}`}</b>: {message}</li>;
            })}
          </ul>
          <p>{refused ? `It was refused with ${status}.` : `Your app got ${status === '' ? 'its response' : status} all the same, because this route only notes what is wrong.`}</p>
        </>
      )}
    </section>
  );
}
