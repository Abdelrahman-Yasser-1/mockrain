import { padSizes } from './file-body.ts';
import { TURN_MS } from './limits.ts';
import type { Written } from './made-file.ts';
import type { Picture } from './picture.ts';

/**
 * A baseline JPEG: blocks of 8 by 8 pixels as waves, with the usual tables of the standard (ITU T.81, Annex K). Colour
 * keeps its full size, so the edges of coloured words stay clean.
 */

/** From 1 to 100. At 90 the squares around words are hard to see. */
const QUALITY = 90;
const LIGHT = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const COLOUR = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, ...Array<number>(38).fill(99)];

/** The order of the 64 waves in the file, from the slowest to the fastest. */
const ZIGZAG = Array.from({ length: 64 }, (_, index) => index).sort((a, b) => {
  const [ua, va, ub, vb] = [a % 8, a >> 3, b % 8, b >> 3];
  return ua + va - ub - vb || ((ua + va) % 2 === 0 ? ua - ub : va - vb);
});

interface Codes {
  /** How many codes there are of 1 to 16 bits, and what they stand for. */
  counts: Buffer;
  symbols: Buffer;
  code: Uint16Array;
  bits: Uint8Array;
}

function codesOf(countsHex: string, symbolsHex: string): Codes {
  const counts = Buffer.from(countsHex, 'hex');
  const symbols = Buffer.from(symbolsHex, 'hex');
  const code = new Uint16Array(256);
  const bits = new Uint8Array(256);
  let [next, at] = [0, 0];
  counts.forEach((count, index) => {
    for (let left = count; left > 0; left -= 1) {
      const symbol = symbols[at++] ?? 0;
      code[symbol] = next++;
      bits[symbol] = index + 1;
    }
    next *= 2;
  });
  return { counts, symbols, code, bits };
}

const STEPS = '000102030405060708090a0b';
const TABLES = {
  light: {
    dc: codesOf('00010501010101010100000000000000', STEPS),
    ac: codesOf(
      '0002010303020403050504040000017d',
      '01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa',
    ),
  },
  colour: {
    dc: codesOf('00030101010101010101010000000000', STEPS),
    ac: codesOf(
      '00020102040403040705040400010277',
      '000102031104052131061241510761711322328108144291a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa',
    ),
  },
};

const scaled = (table: readonly number[]): number[] => table.map((value) => Math.min(Math.max(Math.floor((value * (200 - 2 * QUALITY) + 50) / 100), 1), 255));

/** The factors that the fast transform below leaves in its result, together with the steps of the table. */
function divisors(table: readonly number[]): Float64Array {
  const factor = Array.from({ length: 8 }, (_, k) => (k === 0 ? 1 : Math.cos((k * Math.PI) / 16) * Math.SQRT2));
  return Float64Array.from(table, (value, index) => 1 / (value * (factor[index >> 3] ?? 1) * (factor[index % 8] ?? 1) * 8));
}

/** One line of the transform of Arai, Agui and Nakajima, in place. */
function transform(block: Float64Array, at: number, step: number): void {
  const read = (index: number): number => block[at + index * step] ?? 0;
  const [a0, a1, a2, a3, a4, a5, a6, a7] = [read(0), read(1), read(2), read(3), read(4), read(5), read(6), read(7)];
  const [s0, s1, s2, s3] = [a0 + a7, a1 + a6, a2 + a5, a3 + a4];
  const [d0, d1, d2, d3] = [a0 - a7, a1 - a6, a2 - a5, a3 - a4];
  const [e0, e1, e2, e3] = [s0 + s3, s1 + s2, s1 - s2, s0 - s3];
  block[at] = e0 + e1;
  block[at + 4 * step] = e0 - e1;
  const turned = (e2 + e3) * Math.SQRT1_2;
  block[at + 2 * step] = e3 + turned;
  block[at + 6 * step] = e3 - turned;
  const [f0, f1, f2] = [d3 + d2, d2 + d1, d1 + d0];
  const shared = (f0 - f2) * 0.382683433;
  const g0 = 0.5411961 * f0 + shared;
  const g2 = 1.306562965 * f2 + shared;
  const g1 = f1 * Math.SQRT1_2;
  const [h0, h1] = [d0 + g1, d0 - g1];
  block[at + 5 * step] = h1 + g0;
  block[at + 3 * step] = h1 - g0;
  block[at + step] = h0 + g2;
  block[at + 7 * step] = h0 - g2;
}

/** Writes bits, with the empty byte that has to follow each 0xff. */
class BitWriter {
  private readonly full: Buffer[] = [];
  private chunk = Buffer.alloc(65_536);
  private at = 0;
  private held = 0;
  private count = 0;

  put(code: number, bits: number): void {
    this.held = (this.held << bits) | code;
    this.count += bits;
    while (this.count >= 8) {
      this.count -= 8;
      const byte = (this.held >> this.count) & 0xff;
      this.byte(byte);
      if (byte === 0xff) this.byte(0);
    }
    this.held &= (1 << this.count) - 1;
  }

  private byte(value: number): void {
    if (this.at === this.chunk.length) {
      this.full.push(this.chunk);
      this.chunk = Buffer.alloc(65_536);
      this.at = 0;
    }
    this.chunk[this.at++] = value;
  }

  end(): Buffer {
    if (this.count > 0) this.put((1 << (8 - this.count)) - 1, 8 - this.count);
    return Buffer.concat([...this.full, this.chunk.subarray(0, this.at)]);
  }
}

const levels = new Int32Array(64);

/** Writes one block and gives its middle level, which the next block of this part counts from. */
function writeBlock(block: Float64Array, divide: Float64Array, last: number, { dc, ac }: { dc: Codes; ac: Codes }, out: BitWriter): number {
  for (let line = 0; line < 8; line += 1) transform(block, line * 8, 1);
  for (let line = 0; line < 8; line += 1) transform(block, line, 8);
  let end = 0;
  for (let k = 0; k < 64; k += 1) {
    const from = ZIGZAG[k] ?? 0;
    const level = Math.round((block[from] ?? 0) * (divide[from] ?? 0));
    levels[k] = level;
    if (level !== 0) end = k;
  }
  const value = (codes: Codes, zeros: number, level: number): void => {
    const size = 32 - Math.clz32(Math.abs(level));
    const symbol = zeros * 16 + size;
    out.put(codes.code[symbol] ?? 0, codes.bits[symbol] ?? 0);
    if (size > 0) out.put(level < 0 ? level + (1 << size) - 1 : level, size);
  };
  const middle = levels[0] ?? 0;
  value(dc, 0, middle - last);
  let zeros = 0;
  for (let k = 1; k <= end; k += 1) {
    const level = levels[k] ?? 0;
    if (level === 0) {
      zeros += 1;
      continue;
    }
    for (; zeros > 15; zeros -= 16) out.put(ac.code[0xf0] ?? 0, ac.bits[0xf0] ?? 0);
    value(ac, zeros, level);
    zeros = 0;
  }
  if (end < 63) out.put(ac.code[0] ?? 0, ac.bits[0] ?? 0);
  return middle;
}

async function scan(picture: Picture, light: Float64Array, colour: Float64Array): Promise<Buffer> {
  const { width, height } = picture;
  const out = new BitWriter();
  const rows = Array.from({ length: 8 }, () => new Uint8Array(width * 3));
  const [y, cb, cr] = [new Float64Array(64), new Float64Array(64), new Float64Array(64)];
  let [lastY, lastCb, lastCr] = [0, 0, 0];
  let turn = performance.now();
  for (let top = 0; top < height; top += 8) {
    // The last row and the last column are repeated to fill the blocks at the edge.
    rows.forEach((row, index) => picture.row(Math.min(top + index, height - 1), row));
    for (let left = 0; left < width; left += 8) {
      for (let index = 0; index < 64; index += 1) {
        const row = rows[index >> 3];
        const at = Math.min(left + (index & 7), width - 1) * 3;
        const [r, g, b] = [row?.[at] ?? 0, row?.[at + 1] ?? 0, row?.[at + 2] ?? 0];
        y[index] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
        cb[index] = -0.168736 * r - 0.331264 * g + 0.5 * b;
        cr[index] = 0.5 * r - 0.418688 * g - 0.081312 * b;
      }
      lastY = writeBlock(y, light, lastY, TABLES.light, out);
      lastCb = writeBlock(cb, colour, lastCb, TABLES.colour, out);
      lastCr = writeBlock(cr, colour, lastCr, TABLES.colour, out);
    }
    if (performance.now() - turn > TURN_MS) {
      await new Promise<void>((next) => setImmediate(next));
      turn = performance.now();
    }
  }
  return out.end();
}

function segment(marker: number, ...data: (Buffer | readonly number[])[]): Buffer {
  const body = Buffer.concat(data.map((part) => Buffer.from(part)));
  const head = Buffer.alloc(4);
  head.writeUInt16BE(0xff00 + marker, 0);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
}

/** A comment: a marker, a length and up to 65,533 bytes that readers skip. */
const COMMENT_MIN = 4;
const COMMENT_MAX = 65_537;
const comment = (size: number): Buffer => segment(0xfe, Buffer.alloc(size - COMMENT_MIN));

export async function writeJpeg(picture: Picture): Promise<Written> {
  const { width, height } = picture;
  const [light, colour] = [scaled(LIGHT), scaled(COLOUR)];
  const ordered = (table: readonly number[]): number[] => ZIGZAG.map((from) => table[from] ?? 1);
  const table = (id: number, { counts, symbols }: Codes): Buffer => Buffer.concat([Buffer.from([id]), counts, symbols]);
  return {
    // The start of an image and the usual first block of a JPEG file, with no density. Then the tables and the size.
    before: Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      segment(0xe0, Buffer.from('JFIF\0', 'latin1'), [1, 1, 0, 0, 1, 0, 1, 0, 0]),
      segment(0xdb, [0], ordered(light), [1], ordered(colour)),
      segment(0xc0, [8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]),
      segment(0xc4, table(0x00, TABLES.light.dc), table(0x10, TABLES.light.ac), table(0x01, TABLES.colour.dc), table(0x11, TABLES.colour.ac)),
    ]),
    after: Buffer.concat([segment(0xda, [3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0]), await scan(picture, divisors(light), divisors(colour)), Buffer.from([0xff, 0xd9])]),
    padMin: COMMENT_MIN,
    pad: (total) => {
      const { times, large, rest } = padSizes(total, COMMENT_MIN, COMMENT_MAX);
      return [...(times > 0 ? [{ block: comment(large), times }] : []), ...rest.map(comment)];
    },
  };
}
