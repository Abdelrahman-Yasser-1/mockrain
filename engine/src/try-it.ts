import { createReadStream, readFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { join } from 'node:path';
import type { Readable } from 'node:stream';

import type { AuthService } from './auth.ts';
import type { Engine } from './engine.ts';
import { jsonReply, problemReply, type Reply, type RequestCtx } from './http.ts';
import { publicPathOk } from './public-path.ts';
import { LOCAL_ENVIRONMENT } from './runner/files.ts';
import type { RunnerHeader, RunnerHistoryEntry, RunnerRequest, TryFile, TryReply } from './shared/admin-api.ts';
import { REDACTED, redactUrl } from './shared/redact.ts';
import { DRAFT_HEADER, SCENARIO_HEADER } from './shared/scenarios.ts';

const METHODS: readonly string[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const MAX_TRY_BODY = 8 * 1024 * 1024;
const MAX_REPLY_BYTES = 16 * 1024 * 1024;
/** An image this long still fits in a reply of the admin API, where it is a third longer. */
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const CUT_OFF = 'The backend closed the connection before the response was complete.';
/** The headers the history keeps of a send from a route. A draft's token works once, so it is not one of them. */
const KEPT_HEADERS: readonly string[] = ['content-type', 'authorization', 'accept', SCENARIO_HEADER];
/** The only headers a send from a route may set. */
const PUBLIC_HEADERS: readonly string[] = [...KEPT_HEADERS, DRAFT_HEADER];

/** A send from a route: a path of this backend's public API, with its query. */
export interface TryCall {
  method: string;
  path: string;
  headers: Record<string, string>;
  body?: string;
}

/**
 * A send from a route as the history keeps it: a request that Requests can open and send again. It never holds a token.
 * The one of a signed-in app user becomes `{{$appUser:<name>}}`, which gets a new token on every send.
 */
export function routeRequest(auth: AuthService, call: TryCall): RunnerRequest {
  const headers = KEPT_HEADERS.flatMap((name): RunnerHeader[] => {
    const value = call.headers[name];
    if (value === undefined || (name === 'accept' && value === '*/*')) return [];
    return [{ name, value: name === 'authorization' ? withoutToken(auth, value) : value }];
  });
  const hidden = redactUrl(call.path);
  const kind = /json/i.test(call.headers['content-type'] ?? '') ? 'json' : 'text';
  return {
    method: call.method,
    url: `{{baseUrl}}${hidden.includes('REDACTED') ? hidden : call.path}`,
    headers,
    ...(call.body === undefined || call.body === '' ? {} : { body: { kind, text: call.body } }),
  };
}

function withoutToken(auth: AuthService, authorization: string): string {
  const ctx: Parameters<AuthService['authenticate']>[0] = { method: 'GET', path: '/', url: '/', query: new URLSearchParams(), headers: { authorization }, bodyText: '' };
  return auth.authenticate(ctx) && ctx.user !== undefined ? `Bearer {{$appUser:${ctx.user.username}}}` : REDACTED;
}

/** The entry of a draft test that came to the public port by itself, not through `tryIt`. */
export function directDraft(auth: AuthService, sent: { ctx: RequestCtx; reply: Reply; name: string | undefined; ms: number; at: Date }): RunnerHistoryEntry {
  const { ctx, reply } = sent;
  const headers = Object.fromEntries(Object.entries(ctx.headers).flatMap(([name, value]) => (typeof value === 'string' ? [[name, value]] : [])));
  const request = routeRequest(auth, { method: ctx.method, path: ctx.url, headers, body: ctx.bodyText });
  const entry: RunnerHistoryEntry = { at: new Date(sent.at.getTime() - sent.ms).toISOString(), source: 'draft', request, environment: LOCAL_ENVIRONMENT };
  if (reply.close === true || reply.abandoned === true) return { ...entry, error: 'The backend closed the connection without a response.' };
  if (reply.drop === true) return { ...entry, error: CUT_OFF };
  const payload = reply.raw ?? (reply.body === undefined ? '' : JSON.stringify(reply.body));
  return { ...entry, status: reply.status, ...(sent.name === undefined ? {} : { response: sent.name }), totalMs: sent.ms, size: reply.made === undefined ? Buffer.byteLength(payload) : reply.made.end - reply.made.start + 1 };
}

/** What the audit of a team server keeps of a send from a route: no headers and no body, because both may hold a credential. */
export function tryAuditBody(body: unknown): unknown {
  const { method, path } = (typeof body === 'object' && body !== null ? body : {}) as { method?: unknown; path?: unknown };
  return { ...(typeof method === 'string' ? { method } : {}), ...(typeof path === 'string' ? { path: redactUrl(path) } : {}) };
}

/** Reads what the app wants to send. Headers other than the public ones are left out. */
function parseCall(value: unknown): TryCall | Reply {
  const input = (typeof value === 'object' && value !== null ? value : {}) as { method?: unknown; path?: unknown; headers?: unknown; body?: unknown };
  const method = typeof input.method === 'string' ? input.method.toUpperCase() : '';
  const path = typeof input.path === 'string' ? input.path : '';
  if (!METHODS.includes(method)) return problemReply(400, { detail: `${method} is not an allowed method.` });
  if (!publicPathOk(path)) return problemReply(400, { detail: 'That path cannot be tried.' });
  if (typeof input.body === 'string' && Buffer.byteLength(input.body) > MAX_TRY_BODY) return problemReply(400, { detail: 'The request body is too large.' });
  const headers: Record<string, string> = {};
  for (const pair of Array.isArray(input.headers) ? (input.headers as unknown[]) : []) {
    if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'string' && PUBLIC_HEADERS.includes(pair[0].toLowerCase()) && !/[\r\n]/.test(pair[1])) headers[pair[0].toLowerCase()] = pair[1];
  }
  return { method, path, headers, ...(typeof input.body === 'string' && method !== 'GET' ? { body: input.body } : {}) };
}

/**
 * Sends a request from a route's own screen (T17.D3) to this backend's public API: over its port on a local engine, so it
 * takes the same way as the app's, and in process on a team server. A local engine keeps it in the history (T17.N5) as
 * `draft` when it tests a response that is not saved, else as `route`.
 */
export async function tryIt(engine: Engine, baseUrl: string, value: unknown): Promise<Reply> {
  const call = parseCall(value);
  if ('status' in call) return call;
  if (engine.publicPrefix !== '') return tryInProcess(engine, call);
  const base = new URL(baseUrl);
  let ca: Buffer | undefined;
  if (base.protocol === 'https:') {
    try {
      ca = readFileSync(join(engine.folder.dataDir, 'certs', 'rootCA.pem'));
    } catch {
      return problemReply(409, { detail: 'This backend uses HTTPS but has no CA file yet. Create the certificate in Settings.' });
    }
  }
  // Written before the send, because the send may end the session or remove the user.
  const entry: RunnerHistoryEntry = { at: new Date().toISOString(), source: call.headers[DRAFT_HEADER] === undefined ? 'route' : 'draft', request: routeRequest(engine.auth, call), environment: LOCAL_ENVIRONMENT };
  const own = engine.ownSends.start(baseUrl);
  const mark = own.mark(base);
  const result = await overPort(base, ca, mark === undefined ? call : { ...call, headers: { ...call.headers, [mark.name]: mark.value } });
  const response = own.end();
  if ('error' in result) {
    engine.history.record({ ...entry, error: result.error });
    return problemReply(502, { detail: result.error });
  }
  engine.history.record({ ...entry, status: result.reply.status, ...(response === undefined ? {} : { response }), totalMs: result.reply.ms, size: result.size });
  return jsonReply(200, result.reply);
}

/** The name of a file in a `Content-Disposition` header. */
function nameIn(disposition: string | undefined): string | null {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition ?? '')?.[1];
  try {
    if (encoded !== undefined) return decodeURIComponent(encoded);
  } catch {
    // Not written as the standard says, so the plain name counts.
  }
  return /filename="?([^";]+)"?/i.exec(disposition ?? '')?.[1] ?? null;
}

const isText = (type: string): boolean => type === '' || /^text\/|json|xml|javascript|ecmascript|yaml|graphql|csv|x-www-form-urlencoded/i.test(type);

interface Came {
  status: number;
  type: string | undefined;
  disposition: string | undefined;
  /** Its length, and the bytes when they are not too many to show. */
  size: number;
  bytes: Buffer | undefined;
  ms: number;
}

/** Whether a response is a file: it has a name, or it is not text. */
const isFile = (type: string | undefined, disposition: string | undefined): boolean => nameIn(disposition) !== null || !isText(type ?? '');

/** What the app shows of a response. The bytes of a file that is not text never go into `body`, where they would be damaged. */
function shownReply({ status, type, disposition, size, bytes, ms }: Came): TryReply {
  const file: TryFile | undefined = isFile(type, disposition) ? { name: nameIn(disposition), size } : undefined;
  if (file !== undefined && bytes !== undefined && size > 0 && size <= MAX_IMAGE_BYTES && /^image\//i.test(type ?? '')) file.base64 = bytes.toString('base64');
  return { status, body: bytes !== undefined && isText(type ?? '') ? bytes.toString('utf8') : '', ms, contentType: type ?? null, ...(file === undefined ? {} : { file }) };
}

function overPort(base: URL, ca: Buffer | undefined, call: TryCall): Promise<{ reply: TryReply; size: number } | { error: string }> {
  const started = Date.now();
  return new Promise((done) => {
    const failed = (error: Error): void => done({ error: error.message.split('\n')[0] || 'The backend could not be reached.' });
    // Certificate checks stay on: the request trusts only this backend's rootCA.pem, and the name checked is `localhost`.
    const secure = base.protocol === 'https:';
    const send = secure ? httpsRequest : httpRequest;
    const headers = { ...call.headers, ...(call.body === undefined ? {} : { 'content-length': String(Buffer.byteLength(call.body)) }) };
    const req = send({ host: '127.0.0.1', port: base.port, path: call.path, method: call.method, headers, timeout: 30_000, ...(secure ? { ca, servername: 'localhost' } : {}) }, (res) => {
      const type = res.headers['content-type'];
      const disposition = res.headers['content-disposition'];
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_REPLY_BYTES && isFile(type, disposition)) {
          // Read to its end, as an app does, but only its length is kept.
          chunks.length = 0;
        } else if (size > MAX_REPLY_BYTES) {
          done({ error: 'The reply is larger than 16 MB.' });
          req.destroy();
        } else chunks.push(chunk);
      });
      // The connection closed in the middle of the response.
      res.on('error', () => done({ error: CUT_OFF }));
      res.on('end', () => done({ size, reply: shownReply({ status: res.statusCode ?? 0, type, disposition, size, bytes: size > MAX_REPLY_BYTES ? undefined : Buffer.concat(chunks), ms: Date.now() - started }) }));
    });
    req.on('timeout', () => req.destroy(new Error('The backend did not answer in 30 seconds.')));
    req.on('error', failed);
    req.end(call.body);
  });
}

/** Team server: the engine answers in process (no port to call, and the access key is not needed by a signed-in member). */
async function tryInProcess(engine: Engine, call: TryCall): Promise<Reply> {
  const started = Date.now();
  const url = new URL(call.path, 'http://local');
  const reply = await engine.handle({ method: call.method, path: url.pathname, url: call.path, query: url.searchParams, headers: call.headers, bodyText: call.body ?? '' });
  const type = reply.headers['content-type'];
  const disposition = reply.headers['content-disposition'];
  const shown = (size: number, bytes: Buffer | undefined): Reply => jsonReply(200, shownReply({ status: reply.status, type, disposition, size, bytes, ms: Date.now() - started }) satisfies TryReply);
  const part = reply.file ?? reply.made;
  if (part !== undefined) {
    const size = part.end - part.start + 1;
    if (size > MAX_REPLY_BYTES) return shown(size, undefined);
    const stream: Readable = 'body' in part ? part.body.open(part.start, part.end) : createReadStream(part.path, { start: part.start, end: part.end });
    return shown(size, Buffer.concat((await stream.toArray()) as Buffer[]));
  }
  if (reply.stream !== undefined) {
    reply.stream.destroy();
    return jsonReply(200, { status: reply.status, body: '[a stream]', ms: Date.now() - started, contentType: type ?? null } satisfies TryReply);
  }
  const { raw = reply.body === undefined ? '' : JSON.stringify(reply.body) } = reply;
  const bytes = typeof raw === 'string' ? Buffer.from(raw) : Buffer.from(raw);
  return shown(bytes.length, bytes.subarray(0, MAX_REPLY_BYTES));
}
