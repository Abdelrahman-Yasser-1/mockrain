import { crc32, createDeflate } from 'node:zlib';

import { padSizes } from './file-body.ts';
import type { Written } from './made-file.ts';
import type { Picture } from './picture.ts';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** What a chunk needs around its data: its length, its name and its checksum. */
const CHUNK = 12;
/** A chunk that readers skip: small letters say that it is not needed and that it is our own. */
const FILLER = 'mkPd';
const FILLER_MAX = 65_536;
/** How many bytes of rows go to the compressor at once. */
const BATCH = 262_144;

function chunk(name: string, data: Buffer): Buffer {
  const out = Buffer.alloc(CHUNK + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(name, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** Compresses the rows on the threads of Node, a batch at a time. Each row is written as its difference to the one above. */
async function compress(picture: Picture): Promise<Buffer> {
  const { width, height } = picture;
  const deflate = createDeflate();
  const done = deflate.toArray() as Promise<Buffer[]>;
  const stride = width * 3 + 1;
  const batch = Math.max(Math.floor(BATCH / stride), 1);
  let above = new Uint8Array(width * 3);
  let row = new Uint8Array(width * 3);
  for (let top = 0; top < height; top += batch) {
    const rows = Math.min(batch, height - top);
    const out = Buffer.alloc(rows * stride);
    for (let index = 0; index < rows; index += 1) {
      picture.row(top + index, row);
      const at = index * stride;
      out[at] = 2;
      for (let x = 0; x < row.length; x += 1) out[at + 1 + x] = (row[x] ?? 0) - (above[x] ?? 0);
      [above, row] = [row, above];
    }
    await new Promise<void>((written, failed) => deflate.write(out, (error) => (error ? failed(error) : written())));
  }
  deflate.end();
  return Buffer.concat(await done);
}

export async function writePng(picture: Picture): Promise<Written> {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(picture.width, 0);
  header.writeUInt32BE(picture.height, 4);
  // 8 bits for each of red, green and blue.
  header.set([8, 2, 0, 0, 0], 8);
  const filler = (size: number): Buffer => chunk(FILLER, Buffer.alloc(size - CHUNK));
  return {
    before: Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('IDAT', await compress(picture))]),
    after: chunk('IEND', Buffer.alloc(0)),
    padMin: CHUNK,
    pad: (total) => {
      const { times, large, rest } = padSizes(total, CHUNK, FILLER_MAX);
      return [...(times > 0 ? [{ block: filler(large), times }] : []), ...rest.map(filler)];
    },
  };
}
