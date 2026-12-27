import { crc32, inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import type { FileBody } from '../src/files/file-body.ts';
import { planImage, type ImageWish } from '../src/files/image-plan.ts';
import { FileMaker } from '../src/files/made-file.ts';
import { Rng } from '../src/import/generate.ts';

const bytesOf = async (body: FileBody): Promise<Buffer> => Buffer.concat((await body.open().toArray()) as Buffer[]);
const image = async (wish: ImageWish, bytes?: number): Promise<Buffer> => bytesOf(await new FileMaker().file({ image: planImage(wish, new Rng('writers')), ...(bytes === undefined ? {} : { bytes }) }, false));

interface Pixels {
  width: number;
  height: number;
  at: (x: number, y: number) => string;
}

/** Reads a PNG as the standard says, with every length and checksum checked. */
function readPng(file: Buffer): Pixels {
  expect(file.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const data: Buffer[] = [];
  const names: string[] = [];
  let at = 8;
  while (at < file.length) {
    const length = file.readUInt32BE(at);
    const body = file.subarray(at + 4, at + 8 + length);
    expect(file.readUInt32BE(at + 8 + length)).toBe(crc32(body));
    names.push(body.toString('latin1', 0, 4));
    if (names.at(-1) === 'IDAT') data.push(body.subarray(4));
    at += 12 + length;
  }
  expect(at).toBe(file.length);
  expect([names[0], names.at(-1)]).toEqual(['IHDR', 'IEND']);
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
  expect([...file.subarray(24, 29)]).toEqual([8, 2, 0, 0, 0]);
  const rows = inflateSync(Buffer.concat(data));
  const stride = width * 3 + 1;
  expect(rows.length).toBe(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = rows[y * stride] ?? 0;
    for (let x = 1; x < stride; x += 1) {
      const left = x > 3 ? (rows[y * stride + x - 3] ?? 0) : 0;
      const up = y > 0 ? (rows[(y - 1) * stride + x] ?? 0) : 0;
      expect([0, 1, 2]).toContain(filter);
      rows[y * stride + x] = ((rows[y * stride + x] ?? 0) + (filter === 1 ? left : filter === 2 ? up : 0)) & 255;
    }
  }
  return { width, height, at: (x, y) => `#${rows.subarray(y * stride + 1 + x * 3, y * stride + 4 + x * 3).toString('hex')}` };
}

const inked = ({ width, height, at }: Pixels, colour: string): { x: number; y: number }[] => {
  const found: { x: number; y: number }[] = [];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (at(x, y) === colour) found.push({ x, y });
  return found;
};

/** Reads a baseline JPEG: its markers, its tables and every block, down to the pixels. */
function readJpeg(file: Buffer): Pixels {
  expect(file.readUInt16BE(0)).toBe(0xffd8);
  expect(file.readUInt16BE(file.length - 2)).toBe(0xffd9);
  const quant: number[][] = [];
  const codes = new Map<string, number>();
  let [width, height, at] = [0, 0, 2];
  const parts: { quant: number; dc: number; ac: number }[] = [];
  for (;;) {
    const marker = file.readUInt16BE(at);
    const length = file.readUInt16BE(at + 2);
    const body = file.subarray(at + 4, at + 2 + length);
    expect(marker >> 8).toBe(0xff);
    at += 2 + length;
    if (marker === 0xffdb) for (let from = 0; from < body.length; from += 65) quant[body[from] ?? 0] = [...body.subarray(from + 1, from + 65)];
    if (marker === 0xffc0) {
      [height, width] = [body.readUInt16BE(1), body.readUInt16BE(3)];
      expect(body[5]).toBe(3);
      for (let part = 0; part < 3; part += 1) {
        expect(body[7 + part * 3]).toBe(0x11);
        parts.push({ quant: body[8 + part * 3] ?? 0, dc: 0, ac: 0 });
      }
    }
    if (marker === 0xffc4) {
      for (let from = 0; from < body.length; ) {
        const table = body[from] ?? 0;
        let [code, symbol] = [0, from + 17];
        for (let bits = 1; bits <= 16; bits += 1, code *= 2) for (let left = body[from + bits] ?? 0; left > 0; left -= 1) codes.set(`${String(table)}:${String(bits)}:${String(code++)}`, body[symbol++] ?? 0);
        from = symbol;
      }
    }
    if (marker === 0xffda) {
      parts.forEach((part, index) => Object.assign(part, { dc: (body[2 + index * 2] ?? 0) >> 4, ac: (body[2 + index * 2] ?? 0) & 15 }));
      break;
    }
  }
  let [held, bits] = [0, 0];
  const bit = (): number => {
    if (bits === 0) {
      held = file[at++] ?? 0;
      if (held === 0xff) expect(file[at++]).toBe(0);
      bits = 8;
    }
    bits -= 1;
    return (held >> bits) & 1;
  };
  const symbol = (table: number): number => {
    for (let [length, code] = [1, bit()]; length <= 16; length += 1, code = code * 2 + bit()) {
      const found = codes.get(`${String(table)}:${String(length)}:${String(code)}`);
      if (found !== undefined) return found;
    }
    throw new Error('no such code');
  };
  const value = (size: number): number => {
    let read = 0;
    for (let left = size; left > 0; left -= 1) read = read * 2 + bit();
    return size > 0 && read < 2 ** (size - 1) ? read - 2 ** size + 1 : read;
  };
  const zigzag = Array.from({ length: 64 }, (_, index) => ({ u: index % 8, v: index >> 3 })).sort((a, b) => a.u + a.v - b.u - b.v || ((a.u + a.v) % 2 === 0 ? a.u - b.u : a.v - b.v));
  const wave = Array.from({ length: 8 }, (_, x) => Array.from({ length: 8 }, (__, u) => (u === 0 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos(((2 * x + 1) * u * Math.PI) / 16)));
  const planes = parts.map(() => new Float64Array(width * height));
  const last = [0, 0, 0];
  for (let top = 0; top < height; top += 8) {
    for (let left = 0; left < width; left += 8) {
      parts.forEach((part, index) => {
        const block: { u: number; v: number; level: number }[] = [];
        last[index] = (last[index] ?? 0) + value(symbol(part.dc));
        block.push({ u: 0, v: 0, level: (last[index] ?? 0) * (quant[part.quant]?.[0] ?? 0) });
        for (let k = 1; k < 64; k += 1) {
          const code = symbol(16 + part.ac);
          if (code === 0) break;
          k += code >> 4;
          const level = value(code & 15) * (quant[part.quant]?.[k] ?? 0);
          if (level !== 0) block.push({ ...(zigzag[k] ?? { u: 0, v: 0 }), level });
        }
        for (let y = top; y < Math.min(top + 8, height); y += 1) for (let x = left; x < Math.min(left + 8, width); x += 1) (planes[index] ?? [])[y * width + x] = block.reduce((sum, { u, v, level }) => sum + level * (wave[x - left]?.[u] ?? 0) * (wave[y - top]?.[v] ?? 0), 128);
      });
    }
  }
  // Only the end of the file follows the last block.
  expect(at).toBe(file.length - 2);
  const at8 = (level: number): string => Math.min(Math.max(Math.round(level), 0), 255).toString(16).padStart(2, '0');
  return {
    width,
    height,
    at: (x, y) => {
      const [light = 0, blue = 0, red = 0] = planes.map((plane) => plane[y * width + x] ?? 0);
      return `#${at8(light + 1.402 * (red - 128))}${at8(light - 0.344136 * (blue - 128) - 0.714136 * (red - 128))}${at8(light + 1.772 * (blue - 128))}`;
    },
  };
}

const far = (a: string, b: string): number => Math.max(...[1, 3, 5].map((from) => Math.abs(Number.parseInt(a.slice(from, from + 2), 16) - Number.parseInt(b.slice(from, from + 2), 16))));

describe('X1-AC-2: JPEG', () => {
  it.each(['plain', 'gradient', 'pattern'] as const)('X1-AC-2: a %s one shows the same picture as the PNG', async (style) => {
    // Neither side is a multiple of 8, so the last blocks are only partly seen.
    const wish: Omit<ImageWish, 'format'> = { width: 131, height: 77, style, colors: ['#c03020', '#103080'], text: 'Größe 42' };
    const jpeg = readJpeg(await image({ ...wish, format: 'jpeg' }));
    const png = readPng(await image({ ...wish, format: 'png' }));
    expect([jpeg.width, jpeg.height]).toEqual([131, 77]);
    let sum = 0;
    for (let y = 0; y < 77; y += 1) for (let x = 0; x < 131; x += 1) sum += far(jpeg.at(x, y), png.at(x, y));
    // Edges of strong colours cost the most. The encoder of macOS at 90 is about 16 away on the pattern.
    expect(sum / (131 * 77)).toBeLessThan(10);
    expect(far(jpeg.at(0, 0), png.at(0, 0))).toBeLessThan(16);
    expect(far(jpeg.at(130, 76), png.at(130, 76))).toBeLessThan(16);
  });

  it('X1-AC-4: has exactly the bytes that were asked, and stays a whole JPEG', async () => {
    const wish: ImageWish = { format: 'jpeg', width: 40, height: 40, style: 'plain' };
    const base = (await image(wish)).length;
    for (const bytes of [base, base + 4, base + 5, base + 65_537 + 2, 200_001]) {
      const file = await image(wish, bytes);
      expect(file.length).toBe(bytes);
      expect(readJpeg(file).width).toBe(40);
    }
    // Apps read the size of an image from its first bytes, so the filling comes after it.
    expect((await image(wish, 200_001)).indexOf(Buffer.from([0xff, 0xc0, 0, 17]))).toBeLessThan(200);
    await expect(image(wish, base + 3)).rejects.toThrow(`needs ${(base + 4).toLocaleString('en-US')} bytes or more`);
  });

  it('X1-AC-7: letters that the font lacks are an error that names them', async () => {
    await expect(image({ format: 'jpeg', text: '日本' })).rejects.toThrow('A jpeg image cannot draw "日"');
  });
});

describe('X1-AC-2: SVG', () => {
  it('X1-AC-2: its sizes are plain numbers, because some readers know no percentages', async () => {
    const svg = (await image({ format: 'svg', width: 320, height: 200, style: 'pattern', text: 'Hi' })).toString();
    expect(svg).toContain('<rect width="320" height="200" fill="#');
    expect(svg).not.toContain('%');
  });
});

describe('X1-AC-6: a very large image', () => {
  it.each(['png', 'jpeg'] as const)('X1-AC-6: a %s of the most pixels leaves turns for other work', async (format) => {
    const turns: number[] = [];
    let last = performance.now();
    const clock = setInterval(() => {
      turns.push(performance.now() - last);
      last = performance.now();
    }, 1);
    try {
      expect((await image({ format, width: 4000, height: 3000, style: 'gradient', text: 'Large' })).length).toBeGreaterThan(10_000);
    } finally {
      clearInterval(clock);
    }
    // Drawing in one go would leave one or two turns.
    expect(turns.length).toBeGreaterThan(20);
  }, 30_000);
});

describe('X1-AC-2: PNG', () => {
  it('X1-AC-2: has the size and the colour that were asked', async () => {
    const png = readPng(await image({ format: 'png', width: 31, height: 17, style: 'plain', colors: ['#336699'], text: '' }));
    expect([png.width, png.height]).toEqual([31, 17]);
    expect(inked(png, '#336699')).toHaveLength(31 * 17);
  });

  it('X1-AC-2: a gradient goes from the first colour to the second', async () => {
    const png = readPng(await image({ format: 'png', width: 80, height: 60, style: 'gradient', colors: ['#000000', '#ffffff'], text: '' }));
    const level = (x: number, y: number): number => Number.parseInt(png.at(x, y).slice(1, 3), 16);
    expect(level(0, 0)).toBeLessThan(5);
    expect(level(79, 59)).toBeGreaterThan(250);
    expect(level(40, 30)).toBeGreaterThan(110);
    expect(level(40, 30)).toBeLessThan(145);
  });

  it('X1-AC-2: a pattern has both colours, and the same shapes for the same seed', async () => {
    const wish: ImageWish = { format: 'png', width: 120, height: 90, style: 'pattern', colors: ['#ff0000', '#0000ff'], text: '' };
    const png = readPng(await image(wish));
    expect(inked(png, '#ff0000').length).toBeGreaterThan(1000);
    expect(inked(png, '#0000ff').length).toBeGreaterThan(1000);
    expect(await image(wish)).toEqual(await image(wish));
  });

  it('X1-AC-2: words are drawn in the middle, in their colour, line under line', async () => {
    const png = readPng(await image({ format: 'png', width: 300, height: 200, style: 'plain', colors: ['#000000'], textColor: '#ffffff', text: 'Hello\nHello' }));
    const ink = inked(png, '#ffffff');
    const [xs, ys] = [ink.map(({ x }) => x), ink.map(({ y }) => y)];
    expect(Math.min(...xs) + Math.max(...xs)).toBeGreaterThan(290);
    expect(Math.min(...xs) + Math.max(...xs)).toBeLessThan(310);
    expect(Math.min(...ys)).toBeLessThan(95);
    expect(Math.max(...ys)).toBeGreaterThan(105);
    expect(ys.filter((y) => y === 100)).toHaveLength(0);
    // Two equal lines have the same amount of ink.
    expect(ys.filter((y) => y < 100).length).toBeGreaterThan(200);
  });

  it('X1-AC-2: without text the image shows its size, and a tiny one shows nothing', async () => {
    const wish: ImageWish = { format: 'png', width: 200, height: 100, style: 'plain', colors: ['#000000'], textColor: '#ffffff' };
    expect(await image(wish)).toEqual(await image({ ...wish, text: '200 × 100' }));
    expect(inked(readPng(await image({ ...wish, width: 5, height: 5 })), '#000000')).toHaveLength(25);
  });

  it('X1-AC-2: initials come from the first and the last name', async () => {
    const wish: ImageWish = { format: 'png', width: 128, height: 128, style: 'initials', colors: ['#224466'] };
    expect(await image({ ...wish, text: 'ada king lovelace' })).toEqual(await image({ ...wish, text: 'Al Low' }));
    expect(await image({ ...wish, text: 'ada king lovelace' })).not.toEqual(await image({ ...wish, text: 'Al Mow' }));
  });

  it('X1-AC-4: has exactly the bytes that were asked, and stays a whole PNG', async () => {
    const wish: ImageWish = { format: 'png', width: 40, height: 40, style: 'plain' };
    const base = (await image(wish)).length;
    for (const bytes of [base, base + 12, base + 13, base + 65_536 + 5, 200_001]) {
      const file = await image(wish, bytes);
      expect(file.length).toBe(bytes);
      expect(readPng(file).width).toBe(40);
    }
    await expect(image(wish, base - 1)).rejects.toThrow(`This png file needs ${base.toLocaleString('en-US')} bytes or more`);
    await expect(image(wish, base + 3)).rejects.toThrow(`needs ${(base + 12).toLocaleString('en-US')} bytes or more`);
  });

  it('X1-AC-7: letters that the font lacks are an error that names them', async () => {
    await expect(image({ format: 'png', text: 'مرحبا' })).rejects.toThrow('A png image cannot draw "م"');
  });
});
