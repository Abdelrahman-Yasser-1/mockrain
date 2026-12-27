import { promisify } from 'node:util';
import { crc32, deflateRaw } from 'node:zlib';

import type { Part } from './file-body.ts';
import { turnTaker } from './turns.ts';
import { repeated, type Written } from './written.ts';

const deflate = promisify(deflateRaw);
const LOCAL = 30;
const CENTRAL = 46;
/** Every entry has the same date, 1 January 1980, so the same words give the same bytes. */
const DATE = 0x0021;
/** Names are UTF-8. */
const FLAGS = 0x0800;
const ZEROS = Buffer.alloc(65_536);

interface Entry {
  name: Buffer;
  stored: boolean;
  crc: number;
  packed: number;
  size: number;
  data: Part[];
}

/** The part of both headers that is the same. */
function shared(entry: Entry): Buffer {
  const out = Buffer.alloc(26);
  out.writeUInt16LE(20, 0);
  out.writeUInt16LE(FLAGS, 2);
  out.writeUInt16LE(entry.stored ? 0 : 8, 4);
  out.writeUInt16LE(DATE, 8);
  out.writeUInt32LE(entry.crc, 10);
  out.writeUInt32LE(entry.packed, 14);
  out.writeUInt32LE(entry.size, 18);
  out.writeUInt16LE(entry.name.length, 22);
  return out;
}
const signed = (signature: number): Buffer => {
  const out = Buffer.alloc(4);
  out.writeUInt32LE(signature, 0);
  return out;
};

function assemble(entries: readonly Entry[]): Part[] {
  const parts: Part[] = [];
  const central: Buffer[] = [];
  let at = 0;
  for (const entry of entries) {
    parts.push(Buffer.concat([signed(0x04034b50), shared(entry), entry.name]), ...entry.data);
    // No comment, the first disk, no attributes, and where the entry starts.
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(at, 10);
    central.push(Buffer.concat([signed(0x02014b50), Buffer.from([20, 0]), shared(entry), rest, entry.name]));
    at += LOCAL + entry.name.length + entry.packed;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  return [...parts, directory, end];
}

async function crcOfZeros(length: number): Promise<number> {
  const turn = turnTaker();
  let crc = 0;
  for (let left = length; left > 0; left -= ZEROS.length) {
    crc = crc32(left < ZEROS.length ? ZEROS.subarray(0, left) : ZEROS, crc);
    await turn();
  }
  return crc;
}

/** A plain zip. It gets longer with one more entry of zeros, called `filling`, that no other file in it names. */
export async function writeZip(files: Readonly<Record<string, string>>, filling: string): Promise<Written> {
  const entries: Entry[] = [];
  for (const [name, text] of Object.entries(files)) {
    const whole = Buffer.from(text);
    const packed = await deflate(whole);
    entries.push({ name: Buffer.from(name), stored: false, crc: crc32(whole), packed: packed.length, size: whole.length, data: [packed] });
  }
  const name = Buffer.from(filling);
  const around = LOCAL + CENTRAL + 2 * name.length;
  const bare = assemble(entries);
  return {
    size: bare.reduce((sum, part) => sum + (Buffer.isBuffer(part) ? part.length : 0), 0),
    padMin: around,
    parts: async (extra) => {
      if (extra === 0) return bare;
      const size = extra - around;
      return assemble([...entries, { name, stored: true, crc: await crcOfZeros(size), packed: size, size, data: repeated(ZEROS, size) }]);
    },
  };
}
