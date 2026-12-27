import { Fake } from '../fake.ts';
import { problemReply, type Reply } from '../http.ts';
import { Rng } from '../import/generate.ts';
import { contentDisposition, NOSNIFF, notModified, rangeOf, sanitizeName } from '../media.ts';
import { fill, type PlaceholderContext } from '../placeholders.ts';

import type { ImageFormat, ResponseFile } from './file-schema.ts';
import { planImage } from './image-plan.ts';
import { FILE_BYTES_MAX, IMAGE_TEXT_MAX } from './limits.ts';
import { fileMaker, FileProblem, fingerprintOf, type FileOrder } from './made-file.ts';

const TYPES: Readonly<Record<ImageFormat, { mime: string; endings: readonly string[] }>> = {
  png: { mime: 'image/png', endings: ['png'] },
  jpeg: { mime: 'image/jpeg', endings: ['jpg', 'jpeg'] },
  svg: { mime: 'image/svg+xml', endings: ['svg'] },
};
export const mimeOf = (format: ImageFormat): string => TYPES[format].mime;

/** An order with its name and how it is sent. */
export interface FileOffer {
  order: FileOrder;
  name: string;
  download: boolean;
  /** New for each request: it is not kept, and it has no ranges, because its parts would not fit together. */
  fresh: boolean;
}

/** A value from the definition or a request as a number, or `undefined` when it is none. The limits come later. */
function numberFrom(value: number | string | undefined, values: PlaceholderContext): number | undefined {
  const found = typeof value === 'string' ? fill(value, values) : value;
  if (typeof found === 'number') return Number.isFinite(found) ? found : undefined;
  return typeof found === 'string' && /^\s*-?\d{1,15}(?:\.\d{1,15})?\s*$/.test(found) ? Number(found) : undefined;
}

/** Filled text as one string. Line breaks stay, other control characters go. */
function textFrom(text: string, values: PlaceholderContext, max: number): string {
  const filled = fill(text, values);
  const plain = typeof filled === 'string' ? filled : filled === null || filled === undefined ? '' : typeof filled === 'object' ? JSON.stringify(filled) : String(filled);
  return Array.from(plain.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')).slice(0, max).join('');
}

/** The name with the ending of the format, whatever the request put in it. */
function fileName(name: string, format: ImageFormat): string {
  const safe = sanitizeName(name).slice(0, 200);
  const { endings } = TYPES[format];
  return endings.some((ending) => safe.toLowerCase().endsWith(`.${ending}`)) ? safe : `${safe}.${endings[0] ?? format}`;
}

/** The route, the path and the query as one text. The order of the query does not matter. */
export function addressOf(routeId: string, path: string, query: URLSearchParams): string {
  return JSON.stringify([routeId, path, [...query].sort(([a, x], [b, y]) => (a === b ? Number(x > y) - Number(x < y) : a < b ? -1 : 1))]);
}

/**
 * What a `file` of the definition means for one request. The random values come from the address, so the same address
 * gives the same file, or from the request when each one gets its own.
 */
export function offerOf(file: ResponseFile, values: PlaceholderContext, address: string): FileOffer {
  const fresh = file.random === 'each-request';
  const look = new Rng(fresh ? values.rng.hex(16) : `file:${address}`);
  const rng = new Rng(`${look.hex(16)}:words`);
  const inner: PlaceholderContext = { ...values, rng, uuid: () => new Fake(rng).uuid() };
  const bytes = numberFrom(file.bytes, inner);
  const image = planImage(
    {
      ...file,
      width: numberFrom(file.width, inner),
      height: numberFrom(file.height, inner),
      text: file.text === undefined ? undefined : textFrom(file.text, inner, IMAGE_TEXT_MAX),
    },
    look,
  );
  return {
    order: { image, ...(bytes === undefined ? {} : { bytes: Math.min(Math.max(Math.trunc(bytes), 1), FILE_BYTES_MAX) }) },
    name: fileName(file.name === undefined ? 'image' : textFrom(file.name, inner, 200), file.format),
    download: file.download === true,
    fresh,
  };
}

export interface FileSend {
  status: number;
  /** Headers of the backend, the route and the scenario. What describes the file itself wins over them. */
  headers: Record<string, string>;
  request: Record<string, string | string[] | undefined>;
  signal?: AbortSignal | undefined;
}

/** The reply that carries a file: made or taken from the cache, with its type, length, ETag and one range. */
export async function fileReply(offer: FileOffer, send: FileSend): Promise<Reply> {
  const etag = `"${fingerprintOf(offer.order)}"`;
  // A 304 and a range belong to a plain success. Any other status always sends the whole file.
  const plain = send.status === 200;
  if (plain && notModified(send.request, etag)) return { status: 304, headers: { ...send.headers, etag, ...NOSNIFF } };
  let body;
  try {
    body = await fileMaker.file(offer.order, !offer.fresh, send.signal);
  } catch (error) {
    if (send.signal?.aborted === true) return { status: 499, headers: {}, abandoned: true };
    if (!(error instanceof FileProblem)) throw error;
    return problemReply(error.status, { detail: error.message, ...(error.status === 503 ? { headers: { 'retry-after': '1' } } : {}) });
  }
  if (send.signal?.aborted === true) return { status: 499, headers: {}, abandoned: true };
  const ranges = plain && !offer.fresh;
  const mime = mimeOf(offer.order.image.format);
  const headers: Record<string, string> = {
    'cache-control': offer.fresh ? 'no-store' : 'private, max-age=0, must-revalidate',
    ...send.headers,
    'content-type': mime,
    'accept-ranges': ranges ? 'bytes' : 'none',
    etag,
    'content-disposition': contentDisposition(offer.name, mime, offer.download),
    ...NOSNIFF,
  };
  const range = ranges ? rangeOf(send.request, etag, body.size) : 'ignore';
  if (range === 'unsatisfiable') return problemReply(416, { title: 'Range Not Satisfiable', headers: { 'content-range': `bytes */${String(body.size)}` } });
  const { start, end } = range === 'ignore' ? { start: 0, end: body.size - 1 } : range;
  return {
    status: range === 'ignore' ? send.status : 206,
    headers: { ...headers, 'content-length': String(end - start + 1), ...(range === 'ignore' ? {} : { 'content-range': `bytes ${String(start)}-${String(end)}/${String(body.size)}` }) },
    made: { body, start, end },
  };
}
