import { Fake } from '../fake.ts';
import { problemReply, type Reply } from '../http.ts';
import { Rng } from '../import/generate.ts';
import { contentDisposition, NOSNIFF, notModified, rangeOf, sanitizeName } from '../media.ts';
import { fill, type PlaceholderContext } from '../placeholders.ts';

import { planDocument } from './document-plan.ts';
import { FileProblem } from './file-problem.ts';
import type { ResponseFile } from './file-schema.ts';
import { contentTypeOf, FORMATS, isImage, type DocumentFormat, type FileFormat, type ImageFormat } from './formats.ts';
import { planImage } from './image-plan.ts';
import { DOCUMENT_TEXT_MAX, DOCUMENT_TITLE_MAX, FILE_BYTES_MAX, IMAGE_TEXT_MAX } from './limits.ts';
import { plainText } from './plain-text.ts';
import { tableOf } from './table-text.ts';
import { fileMaker, fingerprintOf, formatOf, type FileOrder } from './made-file.ts';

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

/** A text with its placeholders filled, as one string. */
function filledText(text: string, values: PlaceholderContext): string {
  const filled = fill(text, values);
  return typeof filled === 'string' ? filled : filled === null || filled === undefined ? '' : typeof filled === 'object' ? JSON.stringify(filled) : String(filled);
}

/** The same, cut at `max` letters. Line breaks stay, other control characters go. */
const textFrom = (text: string, values: PlaceholderContext, max: number): string => plainText(filledText(text, values), max);

/**
 * The table of a definition with each value filled on its own. All values together are as long as a text may be. What was
 * read counts, not what was left of it, so a long value is not read again for each cell.
 */
function tableFrom(text: string, values: PlaceholderContext): string[][] {
  let left = DOCUMENT_TEXT_MAX;
  return tableOf(plainText(text, DOCUMENT_TEXT_MAX)).map((row) =>
    row.map((value) => {
      if (left === 0) return '';
      const filled = filledText(value, values);
      const cell = plainText(filled, left);
      left = Math.max(left - filled.length, 0);
      return cell;
    }),
  );
}

/** The name with the ending of the format, whatever the request put in it. */
function fileName(name: string, format: FileFormat): string {
  const safe = sanitizeName(name.slice(0, 200));
  const { endings } = FORMATS[format];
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
  const asked = numberFrom(file.bytes, inner);
  const bytes = asked === undefined ? {} : { bytes: Math.min(Math.max(Math.trunc(asked), 1), FILE_BYTES_MAX) };
  const words = (text: string | undefined, max: number): string | undefined => (text === undefined ? undefined : textFrom(text, inner, max));
  const { format } = file;
  const order: FileOrder = isImage(format)
    ? { image: planImage({ ...file, format, width: numberFrom(file.width, inner), height: numberFrom(file.height, inner), text: words(file.text, IMAGE_TEXT_MAX) }, look), ...bytes }
    : {
        document: planDocument(
          { ...file, format, pages: numberFrom(file.pages, inner), rows: numberFrom(file.rows, inner), title: words(file.title, DOCUMENT_TITLE_MAX), ...(format === 'csv' ? { table: tableFrom(file.text ?? '', inner) } : { text: words(file.text, DOCUMENT_TEXT_MAX) }), exact: asked !== undefined },
          look,
        ),
        ...bytes,
      };
  return { order, name: fileName(words(file.name, 200) ?? usualName(format), format), download: file.download === true, fresh };
}

const usualName = (format: FileFormat): string => (isImage(format) ? 'image' : 'document');

/** The image behind an address of `{{fake.image}}`. Everything comes from the address, and nothing in it is filled in. */
export function linkedImage(format: ImageFormat, width: number, height: number, colour: string, text: string | null): FileOffer {
  const image = planImage({ format, width, height, text: text === null ? undefined : plainText(text, IMAGE_TEXT_MAX) }, new Rng(`link:${colour}`));
  return { order: { image }, name: fileName(usualName(format), format), download: false, fresh: false };
}

/** The document behind an address of `{{fake.document}}`: its words are the title, or the columns of a table. */
export function linkedDocument(format: DocumentFormat, count: number, seed: string, words: string | null): FileOffer {
  const text = words === null ? undefined : plainText(words, DOCUMENT_TITLE_MAX);
  const wish = format === 'csv' ? { rows: count, text } : { pages: count, title: text };
  return { order: { document: planDocument({ format, ...wish }, new Rng(`link:${seed}`)) }, name: fileName(usualName(format), format), download: false, fresh: false };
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
  const format = formatOf(offer.order);
  const { mime } = FORMATS[format];
  const headers: Record<string, string> = {
    'cache-control': offer.fresh ? 'no-store' : 'private, max-age=0, must-revalidate',
    ...send.headers,
    'content-type': contentTypeOf(format),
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
