import { Readable } from 'node:stream';

/** A part of a file: its bytes, or a block that comes again and again. */
export type Part = Buffer | { block: Buffer; times: number };

/** The pages of a document, or the rows of a table below its header. */
export type FileLength = { pages: number } | { rows: number };

/** The largest piece handed to the network at once. */
const PIECE = 65_536;

const sizeOf = (part: Part): number => (Buffer.isBuffer(part) ? part.length : part.block.length * part.times);

/** Small blocks are joined first, so a file of short lines is not sent in thousands of tiny writes. */
function joined(part: Part): Part[] {
  if (Buffer.isBuffer(part) || part.block.length === 0) return Buffer.isBuffer(part) ? [part] : [];
  const together = Math.min(Math.floor(PIECE / part.block.length), part.times);
  if (together <= 1) return [part];
  const block = Buffer.alloc(part.block.length * together, part.block);
  const left = part.times % together;
  return [{ block, times: Math.floor(part.times / together) }, ...(left === 0 ? [] : [block.subarray(0, left * part.block.length)])];
}

/**
 * A file that the engine made, as a list of parts. It knows its length and can start anywhere, so a file of 500 MB needs
 * the memory of its few different blocks, and a range, a slow download and a cut connection need nothing special.
 */
export class FileBody {
  readonly size: number;
  /** The memory the parts use. */
  readonly held: number;
  readonly length: FileLength | undefined;
  private readonly parts: readonly Part[];

  constructor(parts: readonly Part[], length?: FileLength) {
    this.length = length;
    this.parts = parts.flatMap(joined);
    this.size = this.parts.reduce((sum, part) => sum + sizeOf(part), 0);
    this.held = this.parts.reduce((sum, part) => sum + (Buffer.isBuffer(part) ? part.length : part.block.length), 0);
  }

  /** The bytes from `start` to `end`, both included. Nothing is made before the stream is read. */
  open(start = 0, end = this.size - 1): Readable {
    return Readable.from(this.pieces(start, end), { objectMode: false, highWaterMark: PIECE });
  }

  private *pieces(start: number, end: number): Generator<Buffer> {
    let at = 0;
    for (const part of this.parts) {
      const size = sizeOf(part);
      const block = Buffer.isBuffer(part) ? part : part.block;
      // Where this part is read from and to, counted from its own start.
      let from = Math.max(start - at, 0);
      const to = Math.min(end - at + 1, size);
      while (from < to) {
        const inBlock = from % block.length;
        const length = Math.min(block.length - inBlock, to - from, PIECE);
        yield block.subarray(inBlock, inBlock + length);
        from += length;
      }
      at += size;
    }
  }
}

/** Cuts `total` bytes into parts of `min` to `max`: as many of the largest as fit, and the rest. `total` is at least `min`. */
export function padSizes(total: number, min: number, max: number): { times: number; large: number; rest: number[] } {
  const times = Math.floor(total / max);
  const left = total % max;
  if (left === 0 || left >= min) return { times, large: max, rest: left === 0 ? [] : [left] };
  // The rest is too short for a part of its own, so it takes some bytes from the last large one.
  return { times: times - 1, large: max, rest: [max - min, left + min] };
}
