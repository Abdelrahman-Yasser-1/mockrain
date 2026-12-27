import { createHash } from 'node:crypto';

import { writeCsv } from './csv.ts';
import type { DocumentPlan } from './document-plan.ts';
import { writeDocx } from './docx.ts';
import { FileBody } from './file-body.ts';
import { cannotDraw, missingFrom } from './file-schema.ts';
import type { FileFormat } from './formats.ts';
import type { ImagePlan } from './image-plan.ts';
import { writeJpeg } from './jpeg.ts';
import { FILE_CACHE_BYTES, FILES_AT_ONCE, FILES_WAITING_MAX } from './limits.ts';
import { writePdf } from './pdf.ts';
import { paint } from './picture.ts';
import { writePng } from './png.ts';
import { writeSvg } from './svg.ts';
import { writeTxt } from './txt.ts';
import type { Written } from './written.ts';

/** A file that cannot be made as asked, with the reason in words. */
export class FileProblem extends Error {
  readonly status: 422 | 503;
  constructor(status: 422 | 503, message: string) {
    super(message);
    this.name = 'FileProblem';
    this.status = status;
  }
}

/** One file to make: a plan, and its exact length when somebody asked for one. */
export type FileOrder = ({ image: ImagePlan } | { document: DocumentPlan }) & { bytes?: number | undefined };

export const formatOf = (order: FileOrder): FileFormat => ('image' in order ? order.image.format : order.document.format);

/** Goes up when a writer changes what it writes, so a client does not keep the old file under the same ETag. */
const WRITERS = 1;
/** The same order always gives the same bytes, so its fingerprint is known before the file is made. */
export const fingerprintOf = (order: FileOrder): string => createHash('sha256').update(JSON.stringify([WRITERS, process.versions.zlib, order])).digest('hex').slice(0, 32);

const count = (value: number): string => value.toLocaleString('en-US');

async function makeFile(order: FileOrder): Promise<FileBody> {
  const format = formatOf(order);
  const missing = missingFrom(format, 'image' in order ? order.image.text : `${order.document.title}\n${order.document.text ?? ''}`);
  if (missing !== undefined) throw new FileProblem(422, cannotDraw(format, missing));
  const { size, padMin, parts } = await write(order);
  const extra = (order.bytes ?? size) - size;
  if (extra !== 0 && extra < padMin) {
    throw new FileProblem(422, `This ${format} file needs ${count(size + (extra < 0 ? 0 : padMin))} bytes or more, and the route asks for ${count(order.bytes ?? 0)}. Ask for more bytes, or make the ${'image' in order ? 'image' : 'document'} smaller.`);
  }
  return new FileBody(await parts(extra));
}

function write(order: FileOrder): Written | Promise<Written> {
  if ('image' in order) {
    const { image } = order;
    return image.format === 'png' ? writePng(paint(image)) : image.format === 'jpeg' ? writeJpeg(paint(image)) : writeSvg(image);
  }
  const { document } = order;
  switch (document.format) {
    case 'pdf':
      return writePdf(document);
    case 'docx':
      return writeDocx(document);
    case 'csv':
      return writeCsv(document);
    case 'txt':
      return writeTxt(document);
  }
}

/**
 * Makes files, a few at a time. Requests for the same file share one, and the last ones are kept in a small cache, so an
 * app that shows a picture again and again costs nothing.
 */
export class FileMaker {
  private readonly made = new Map<string, FileBody>();
  private held = 0;
  /** The files on their way, and how many requests wait for each. */
  private readonly making = new Map<string, { file: Promise<FileBody>; wanted: number }>();
  private running = 0;
  private readonly waiting: (() => void)[] = [];
  private readonly make: (order: FileOrder) => Promise<FileBody>;

  constructor(make: (order: FileOrder) => Promise<FileBody> = makeFile) {
    this.make = make;
  }

  /** `keep` is false for a file that no other request will ask for. A file whose clients all left before its turn is not made. */
  async file(order: FileOrder, keep: boolean, signal?: AbortSignal): Promise<FileBody> {
    const key = fingerprintOf(order);
    const before = this.made.get(key);
    if (before !== undefined) {
      // Used again, so it moves to the end of the line of those that go first.
      this.made.delete(key);
      this.made.set(key, before);
      return before;
    }
    let job = this.making.get(key);
    if (job === undefined) {
      const mine = { wanted: 0, file: undefined as unknown as Promise<FileBody> };
      job = mine;
      this.making.set(key, mine);
      // Started after this request is counted below, because work without a client is dropped.
      mine.file = Promise.resolve()
        .then(() => this.inTurn(() => (mine.wanted > 0 ? this.make(order) : Promise.reject(new FileProblem(503, 'The client left before the file was made.')))))
        .finally(() => this.making.delete(key));
      mine.file.then((body) => (keep ? this.keep(key, body) : undefined), () => undefined);
    }
    const wanted = job;
    if (signal?.aborted !== true) wanted.wanted += 1;
    const leave = (): void => void (wanted.wanted -= 1);
    signal?.addEventListener('abort', leave, { once: true });
    try {
      return await wanted.file;
    } finally {
      signal?.removeEventListener('abort', leave);
    }
  }

  private keep(key: string, body: FileBody): void {
    if (body.held > FILE_CACHE_BYTES / 4) return;
    this.made.set(key, body);
    this.held += body.held;
    for (const [oldest, old] of this.made) {
      if (this.held <= FILE_CACHE_BYTES) break;
      this.made.delete(oldest);
      this.held -= old.held;
    }
  }

  private async inTurn<T>(work: () => Promise<T>): Promise<T> {
    if (this.running >= FILES_AT_ONCE) {
      if (this.waiting.length >= FILES_WAITING_MAX) throw new FileProblem(503, 'Too many files are being made at once. Try again in a moment.');
      // The one that ends hands its place over, so `running` does not change.
      await new Promise<void>((start) => this.waiting.push(start));
    } else this.running += 1;
    try {
      return await work();
    } finally {
      const next = this.waiting.shift();
      if (next === undefined) this.running -= 1;
      else next();
    }
  }
}

/** One for the whole process: the backends of a team server share the computer too. */
export const fileMaker = new FileMaker();
