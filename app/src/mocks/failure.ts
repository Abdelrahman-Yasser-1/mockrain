import { BRAND } from '../brand';

/** Why a call has no response. `stopped`, `closed` and `certificate` have a place in the app that helps. */
export type FailureKind = 'stopped' | 'timeout' | 'closed' | 'certificate' | 'offline' | 'other';
export type Failure = Readonly<{ kind: FailureKind; title: string; text: string }>;

/** The first that matches wins. The texts come from the engine, the desktop app, Node and the browser. */
const KNOWN: readonly (readonly [RegExp, Failure])[] = [
  [/ECONNREFUSED|start the backend first|backend is not running/i, { kind: 'stopped', title: 'The backend is not running', text: 'Start it, then send again.' }],
  [/did not answer in|timed? ?out/i, { kind: 'timeout', title: 'No response in time', text: 'The backend took too long. Look for a long delay on this route or in Simulate, then send again.' }],
  [/no CA file/i, { kind: 'certificate', title: 'The certificate is missing', text: 'This backend uses HTTPS. Create its certificate in Settings, then send again.' }],
  [/^No token was issued/i, { kind: 'other', title: 'The request was not sent', text: '' }],
  // Before the certificate: the desktop app names both when it cannot connect.
  [/no connection to|failed to fetch|load failed|networkerror|could not connect to the server/i, { kind: 'offline', title: `No connection to ${BRAND.product.name}`, text: `This window cannot reach ${BRAND.product.name}. Check that it still runs and that your network works, then send again.` }],
  [/certificate|altname/i, { kind: 'certificate', title: 'The certificate was not accepted', text: 'Create the certificate again in Settings, then send again.' }],
  [/hang up|ECONNRESET|EPIPE|closed the connection/i, { kind: 'closed', title: 'The backend closed the connection', text: 'No whole response came back. Simulate or this route can do this on purpose. If they do not, look at the engine log.' }],
];

/** What happened to a call that has no response, and what to do, in plain words. */
export function failureOf(error: string): Failure {
  const known = KNOWN.find(([pattern]) => pattern.test(error))?.[1];
  if (known === undefined) return { kind: 'other', title: 'The request was not sent', text: error };
  return known.text === '' ? { ...known, text: error } : known;
}
