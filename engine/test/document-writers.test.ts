import { crc32, inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { planDocument, type DocumentWish } from '../src/files/document-plan.ts';
import type { FileBody } from '../src/files/file-body.ts';
import { FileMaker } from '../src/files/made-file.ts';
import { Rng } from '../src/import/generate.ts';

const bytesOf = async (body: FileBody): Promise<Buffer> => Buffer.concat((await body.open().toArray()) as Buffer[]);
const make = async (wish: DocumentWish, bytes?: number, seed = 'docs'): Promise<Buffer> => bytesOf(await new FileMaker().file({ document: planDocument({ ...wish, exact: bytes !== undefined }, new Rng(seed)), ...(bytes === undefined ? {} : { bytes }) }, false));

interface Pdf {
  pages: { box: number[]; lines: string[] }[];
  title: string;
}
/** Follows a PDF as a reader does: from its end to the table, and from there to each object. */
function readPdf(file: Buffer): Pdf {
  const text = file.toString('latin1');
  expect(text.startsWith('%PDF-1.')).toBe(true);
  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text.slice(-1024))?.[1]);
  expect(text.slice(start, start + 5)).toBe('xref\n');
  const count = Number(/^xref\n0 (\d+)\n/.exec(text.slice(start, start + 40))?.[1]);
  const first = text.indexOf('\n', start + 5) + 1;
  const object = (id: number): string => {
    const at = Number(text.slice(first + id * 20, first + id * 20 + 10));
    expect(text.slice(at, at + 20)).toMatch(new RegExp(`^${String(id)} 0 obj\n`));
    return text.slice(at, text.indexOf('\nendobj\n', at));
  };
  expect(text.slice(first, first + 20)).toBe('0000000000 65535 f \n');
  for (let id = 1; id < count; id += 1) object(id);
  const trailer = text.slice(first + count * 20, first + count * 20 + 200);
  const root = object(Number(/\/Root (\d+) 0 R/.exec(trailer)?.[1]));
  const tree = object(Number(/\/Pages (\d+) 0 R/.exec(root)?.[1]));
  const kids = [...(/\/Kids \[([^\]]*)\]/.exec(tree)?.[1] ?? '').matchAll(/(\d+) 0 R/g)].map((kid) => Number(kid[1]));
  expect(Number(/\/Count (\d+)/.exec(tree)?.[1])).toBe(kids.length);
  const info = object(Number(/\/Info (\d+) 0 R/.exec(trailer)?.[1]));
  const title = Buffer.from(/\/Title <FEFF([0-9A-F]*)>/.exec(info)?.[1] ?? '', 'hex').swap16().toString('utf16le');
  return {
    title,
    pages: kids.map((kid) => {
      const page = object(kid);
      const content = object(Number(/\/Contents (\d+) 0 R/.exec(page)?.[1]));
      const [, length = '', stream = ''] = /<< \/Length (\d+) >>\nstream\n([\s\S]*)\nendstream$/.exec(content) ?? [];
      expect(stream.length).toBe(Number(length));
      return { box: (/\/MediaBox \[([^\]]*)\]/.exec(page)?.[1] ?? '').split(' ').map(Number), lines: [...stream.matchAll(/<([0-9A-F]*)> Tj/g)].map((line) => new TextDecoder('windows-1252').decode(Buffer.from(line[1] ?? '', 'hex'))) };
    }),
  };
}

/** Reads a zip from its end, and checks every length and checksum. */
function readZip(file: Buffer): Map<string, Buffer> {
  const end = file.length - 22;
  expect(file.readUInt32LE(end)).toBe(0x06054b50);
  const found = new Map<string, Buffer>();
  let at = file.readUInt32LE(end + 16);
  expect(at + file.readUInt32LE(end + 12)).toBe(end);
  let next = 0;
  for (let left = file.readUInt16LE(end + 10); left > 0; left -= 1) {
    expect(file.readUInt32LE(at)).toBe(0x02014b50);
    const [packed, size, nameLength, local] = [file.readUInt32LE(at + 20), file.readUInt32LE(at + 24), file.readUInt16LE(at + 28), file.readUInt32LE(at + 42)];
    const name = file.toString('utf8', at + 46, at + 46 + nameLength);
    // Nothing stands between the entries, and both headers say the same.
    expect(local).toBe(next);
    expect(file.readUInt32LE(local)).toBe(0x04034b50);
    expect(file.subarray(local + 6, local + 28)).toEqual(file.subarray(at + 8, at + 30));
    const data = file.subarray(local + 30 + nameLength, local + 30 + nameLength + packed);
    next = local + 30 + nameLength + packed;
    const whole = file.readUInt16LE(at + 10) === 8 ? inflateRawSync(data) : data;
    expect([whole.length, crc32(whole)]).toEqual([size, file.readUInt32LE(at + 16)]);
    found.set(name, whole);
    at += 46 + nameLength;
  }
  expect(next).toBe(file.readUInt32LE(end + 16));
  return found;
}
const documentXml = (file: Buffer): string => readZip(file).get('word/document.xml')?.toString('utf8') ?? '';
const pagesOfDocx = (xml: string): number => (xml.match(/<w:pageBreakBefore\/>/g) ?? []).length + 1;
const wordsOfDocx = (xml: string): string => [...xml.matchAll(/<w:t [^>]*>([^<]*)<\/w:t>/g)].map((run) => run[1]).join('\n');

/** Reads a CSV as RFC 4180 says: a value in quotes may hold commas, quotes and line breaks. */
function readCsv(file: Buffer): string[][] {
  const text = file.toString('utf8');
  expect(text.endsWith('\r\n')).toBe(true);
  const rows: string[][] = [[]];
  for (const [, value = '', end] of text.slice(0, -2).matchAll(/("(?:[^"]|"")*"|[^",\r\n]*)(,|\r\n|$)/g)) {
    rows.at(-1)?.push(value.replace(/^"|"$/g, '').replaceAll('""', '"'));
    if (end === '\r\n') rows.push([]);
    if (end === '') break;
  }
  return rows;
}

describe('X1-AC-3: PDF', () => {
  it('X1-AC-3: has the pages, the paper, the title and the words that were asked', async () => {
    const pdf = readPdf(await make({ format: 'pdf', pages: 7, paper: 'letter', sideways: true, title: 'Größe & (more) \\ €', text: 'First line\nSecond (line)' }));
    expect(pdf.pages).toHaveLength(7);
    for (const { box } of pdf.pages) expect(box).toEqual([0, 0, 792, 612]);
    expect(pdf.title).toBe('Größe & (more) \\ €');
    expect(pdf.pages[0]?.lines.slice(0, 3)).toEqual(['Größe & (more) \\ €', 'First line', 'Second (line)']);
    // The rest is made-up text, up to the end.
    for (const { lines } of pdf.pages) expect(lines.length).toBeGreaterThan(20);
    expect(pdf.pages[6]?.lines.at(-1)).toBe('7 / 7');
  });

  it('X1-AC-3: is one page of A4 with made-up text when nothing is asked, and no made-up text follows words of your own', async () => {
    const [page, ...more] = readPdf(await make({ format: 'pdf' })).pages;
    expect([page?.box, more.length]).toEqual([[0, 0, 595.28, 841.89], 0]);
    expect(page?.lines.length).toBeGreaterThan(30);
    expect(readPdf(await make({ format: 'pdf', text: 'Total 28.00' })).pages).toEqual([{ box: [0, 0, 595.28, 841.89], lines: ['Total 28.00'] }]);
    expect(readPdf(await make({ format: 'pdf', text: '', pages: 2 })).pages.map(({ lines }) => lines)).toEqual([['1 / 2'], ['2 / 2']]);
  });

  it('X1-AC-3: long words of your own get as many pages as they need, or are cut with a sign', async () => {
    const text = Array.from({ length: 200 }, (_, index) => `Line ${String(index + 1)}`).join('\n');
    const all = readPdf(await make({ format: 'pdf', text })).pages;
    expect(all.length).toBeGreaterThan(3);
    expect(all.flatMap(({ lines }) => lines)).toContain('Line 200');
    const cut = readPdf(await make({ format: 'pdf', text, pages: 1 })).pages;
    expect(cut).toHaveLength(1);
    expect(cut[0]?.lines.join('\n')).toMatch(/…$/);
  });

  it('X1-AC-7: letters that its fonts lack are an error that names them', async () => {
    await expect(make({ format: 'pdf', text: 'مرحبا' })).rejects.toThrow('A pdf file cannot show "م"');
    await expect(make({ format: 'pdf', title: '日本' })).rejects.toThrow('docx');
  });
});

describe('X1-AC-3: DOCX', () => {
  it('X1-AC-3: has the pages, the paper, the title and the words that were asked', async () => {
    const file = await make({ format: 'docx', pages: 4, paper: 'letter', sideways: true, title: 'A <b> & "c"', text: 'One </w:t> two\nمرحبا بالعالم' });
    const xml = documentXml(file);
    expect(pagesOfDocx(xml)).toBe(4);
    expect(xml).toContain('<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>');
    expect(wordsOfDocx(xml)).toContain('A &lt;b&gt; &amp; &quot;c&quot;\nOne &lt;/w:t&gt; two\nمرحبا بالعالم');
    expect(xml).toMatch(/<w:bidi\/>.*<w:rtl\/>.*مرحبا/);
    expect(xml.match(/<w:p>/g)?.length).toBe(xml.match(/<\/w:p>/g)?.length);
    expect(readZip(file).get('docProps/core.xml')?.toString()).toContain('<dc:title>A &lt;b&gt;');
    expect([...readZip(file).keys()][0]).toBe('[Content_Types].xml');
  });

  it('X1-AC-3: a word that is wider than the page keeps its letters together', async () => {
    const word = 'https://example.com/' + 'abcdefghij'.repeat(40);
    expect(wordsOfDocx(documentXml(await make({ format: 'docx', text: `See  ${word} now` })))).toBe(`See  ${word} now`);
    const { lines } = readPdf(await make({ format: 'pdf', text: word })).pages[0] ?? { lines: [] };
    expect([lines.length > 3, lines.join('')]).toEqual([true, word]);
  });

  it('X1-AC-3: is one page of A4 when nothing is asked', async () => {
    const xml = documentXml(await make({ format: 'docx' }));
    expect(pagesOfDocx(xml)).toBe(1);
    expect(xml).toContain('<w:pgSz w:w="11906" w:h="16838"/>');
    expect(wordsOfDocx(xml).length).toBeGreaterThan(1000);
  });
});

describe('X1-AC-3: TXT and CSV', () => {
  it('X1-AC-3: a text has its title, its words and its pages', async () => {
    const pages = (await make({ format: 'txt', pages: 3, title: 'Report', text: 'مرحبا\nTwo' })).toString('utf8').split('\f');
    expect(pages).toHaveLength(3);
    expect(pages[0]).toMatch(/^Report\n======\n\nمرحبا\nTwo\n/);
    for (const line of pages.join('').split('\n')) expect(line.length).toBeLessThanOrEqual(80);
  });

  it('X1-AC-3: a table has its rows and its columns', async () => {
    const usual = readCsv(await make({ format: 'csv', rows: 250 }));
    expect(usual).toHaveLength(251);
    expect(usual[0]).toEqual(['id', 'name', 'email', 'city', 'amount', 'date']);
    expect(usual[250]?.[0]).toBe('250');
    for (const row of usual) expect(row).toHaveLength(6);
    const own = readCsv(await make({ format: 'csv', rows: 3, text: 'id, first name, "Total, all", price' }));
    expect(own[0]).toEqual(['id', 'first name', 'Total, all', 'price']);
    for (const row of own.slice(1)) expect([row.length, Number.isFinite(Number(row[3]))]).toEqual([4, true]);
  });

  it('X1-AC-3: rows of your own come first, and made-up ones only fill up the number that was asked', async () => {
    const text = 'id,name,note\n1,"Haddad, Mona","says ""hi""\nagain"\n\n2,Omar\n';
    const own = [['1', 'Haddad, Mona', 'says "hi"\nagain'], ['2', 'Omar', '']];
    expect(readCsv(await make({ format: 'csv', text })).slice(1)).toEqual(own);
    const four = readCsv(await make({ format: 'csv', text, rows: 4 })).slice(1);
    expect([four.slice(0, 2), four.length, four[3]?.[0]]).toEqual([own, 4, '4']);
    expect(readCsv(await make({ format: 'csv', text, rows: 1 })).slice(1)).toEqual(own.slice(0, 1));
    const exact = await make({ format: 'csv', text }, 5000);
    expect([exact.length, readCsv(exact).slice(1, 3)]).toEqual([5000, own]);
  });

  it('X1-AC-3: values that do not fit in the columns are an error, never left out', async () => {
    await expect(make({ format: 'csv', text: 'id,name\n1,Haddad, Mona' })).rejects.toThrow('Row 1 has 3 values, and the table has 2 columns. Write quotes around a value with a comma.');
    await expect(make({ format: 'csv', text: Array.from({ length: 51 }, () => 'a').join(',') })).rejects.toThrow('A table has at most 50 columns, and this one has 51.');
  });

  it('X1-AC-3: made-up values fit the name of their column and stay as they are', async () => {
    for (const [, phone = '', lat = ''] of readCsv(await make({ format: 'csv', text: 'id,phone,lat', rows: 50 })).slice(1)) expect([phone, Number.isFinite(Number(lat))]).toEqual([expect.stringMatching(/^\+/), true]);
  });

  it('X1-AC-6: a table with many long cells stops at its limit in place of filling the memory', async () => {
    const wide = Array.from({ length: 50 }, () => 'bio').join(',');
    await expect(make({ format: 'csv', rows: 20_000, text: wide })).rejects.toThrow('This table is longer than 32,000,000 bytes. Ask for fewer rows or columns.');
    expect(readCsv(await make({ format: 'csv', rows: 20, text: wide }))).toHaveLength(21);
  }, 30_000);

  it('X1-AC-6: a value from a request cannot be a formula', async () => {
    expect(readCsv(await make({ format: 'csv', rows: 1, text: 'id,=1+1,@x\n1,=A1,+1 (202) 555-0100' }))).toEqual([['id', "'=1+1", "'@x"], ['1', "'=A1", '+1 (202) 555-0100']]);
  });
});

describe('X1-AC-4: documents of an exact length', () => {
  it('X1-AC-4: a PDF stays whole', async () => {
    const base = (await make({ format: 'pdf', text: 'Hi' })).length;
    for (const bytes of [base, base + 1, base + 2, base + 1025, 3_000_001]) {
      const file = await make({ format: 'pdf', text: 'Hi' }, bytes);
      expect(file.length).toBe(bytes);
      expect(readPdf(file).pages[0]?.lines).toEqual(['Hi']);
    }
    await expect(make({ format: 'pdf', text: 'Hi' }, base - 1)).rejects.toThrow(`This pdf file needs ${base.toLocaleString('en-US')} bytes or more`);
  });

  it('X1-AC-4: a DOCX stays whole, and names the filling', async () => {
    const base = (await make({ format: 'docx', text: 'Hi' })).length;
    const smallest = Number(/needs ([\d,]+) bytes/.exec(await make({ format: 'docx', text: 'Hi' }, base + 1).then(String, String))?.[1]?.replaceAll(',', ''));
    expect(smallest).toBeGreaterThan(base + 1);
    for (const bytes of [base, smallest, smallest + 1, 3_000_001]) {
      const file = await make({ format: 'docx', text: 'Hi' }, bytes);
      expect(file.length).toBe(bytes);
      expect(wordsOfDocx(documentXml(file))).toBe('Hi');
      expect(readZip(file).get('[Content_Types].xml')?.toString()).toContain('Extension="bin"');
    }
  });

  it('X1-AC-4: a text and a table are full of words and rows, down to a few bytes', async () => {
    for (const bytes of [1, 10, 81, 5000, 300_001]) {
      const file = await make({ format: 'txt' }, bytes);
      expect(file.length).toBe(bytes);
      expect(file.toString('latin1')).toMatch(/^[\n -~]+$/);
    }
    const header = 'id,name,email,city,amount,date\r\n'.length;
    for (const bytes of [header, header + 7, header + 8, header + 90, 5000, 5001, 5002, 5003, 300_001]) {
      const file = await make({ format: 'csv' }, bytes);
      expect(file.length).toBe(bytes);
      for (const row of readCsv(file)) expect(row).toHaveLength(6);
    }
    await expect(make({ format: 'csv' }, header + 1)).rejects.toThrow(`needs ${String(header + 7)} bytes`);
    await expect(make({ format: 'csv' }, 5)).rejects.toThrow(`needs ${String(header)} bytes`);
  });
});

describe('X1-AC-5: the same seed gives the same document', () => {
  it.each(['pdf', 'docx', 'txt', 'csv'] as const)('X1-AC-5: %s', async (format) => {
    expect(await make({ format })).toEqual(await make({ format }));
    expect(await make({ format }, undefined, 'other')).not.toEqual(await make({ format }));
  });
});

describe('X1-AC-6: the largest documents', () => {
  it('X1-AC-6: 500 pages and 100,000 rows leave turns for other work', async () => {
    for (const wish of [{ format: 'pdf', pages: 500 }, { format: 'docx', pages: 500 }, { format: 'csv', rows: 100_000 }] as const) {
      let [turns, longest, last] = [0, 0, performance.now()];
      const clock = setInterval(() => {
        turns += 1;
        longest = Math.max(longest, performance.now() - last);
        last = performance.now();
      }, 1);
      const file = await make(wish).finally(() => clearInterval(clock));
      expect(file.length, wish.format).toBeGreaterThan(100_000);
      expect(turns, wish.format).toBeGreaterThan(3);
      expect(longest, wish.format).toBeLessThan(400);
    }
  }, 60_000);
});
