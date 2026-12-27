import type { FileLength, Part } from './file-body.ts';

/** What a writer gives: a file that can still be made longer. */
export interface Written {
  /** Its length as it is. */
  size: number;
  /** The fewest bytes that can be added. */
  padMin: number;
  /** The parts of the file with `extra` more bytes: 0, or `padMin` and up. */
  parts: (extra: number) => Part[] | Promise<Part[]>;
  /** What a person counts in it. Left out when its exact length decides that. */
  length?: FileLength;
}

/** A file in two halves, with a place between them that readers skip. */
export function withGap(before: Buffer, after: Buffer, padMin: number, pad: (extra: number) => Part[]): Written {
  return { size: before.length + after.length, padMin, parts: (extra) => [before, ...(extra === 0 ? [] : pad(extra)), after] };
}

/** `extra` bytes from a block that comes again and again, and at last its first bytes. */
export const repeated = (block: Buffer, extra: number): Part[] => [{ block, times: Math.floor(extra / block.length) }, block.subarray(0, extra % block.length)];
/** The same, with the last bytes of the block at the end. */
export const repeatedToEnd = (block: Buffer, extra: number): Part[] => [{ block, times: Math.floor(extra / block.length) }, block.subarray(block.length - (extra % block.length))];
