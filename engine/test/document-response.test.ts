import { afterEach, describe, expect, it } from 'vitest';

import { DOCUMENT_PAGES_MAX, DOCUMENT_ROWS_MAX, DOCUMENT_TEXT_MAX, IMAGE_TEXT_MAX } from '../src/files/limits.ts';
import { Rng } from '../src/import/generate.ts';
import { buildOpenApi } from '../src/openapi.ts';
import { fill, type PlaceholderContext } from '../src/placeholders.ts';
import { BackendSchema, DefinitionError, parseBackend, type BackendInput } from '../src/schema.ts';
import { generateTypes } from '../src/types-gen.ts';

import { json, serve, stopAll } from './helpers.ts';

afterEach(stopAll);

const backend = (file: Record<string, unknown>, extra: Record<string, unknown> = {}): BackendInput => ({ name: 'documents', endpoints: [{ id: 'doc', type: 'static', method: 'GET', path: '/doc/:id', file, ...extra }] }) as BackendInput;
const problems = (file: Record<string, unknown>): string => {
  try {
    parseBackend(backend(file));
    return '';
  } catch (error) {
    return error instanceof DefinitionError ? error.message : String(error);
  }
};
const start = async (file: Record<string, unknown>, extra?: Record<string, unknown>): Promise<string> => (await serve(backend(file, extra))).url;
const text = async (url: string): Promise<string> => Buffer.from(await (await fetch(url)).arrayBuffer()).toString('latin1');
const pagesOf = (pdf: string): number => Number(/\/Count (\d+)/.exec(pdf)?.[1]);
const HELLO = Buffer.from('Hello 7').toString('hex').toUpperCase();

describe('X1-AC-1: the fields of a document', () => {
  it('X1-AC-1: each format takes its own fields', () => {
    for (const file of [
      { format: 'pdf', pages: 3, paper: 'letter', sideways: true, title: 'T', text: 'x', bytes: 90_000, name: 'a', download: true, random: 'each-request' },
      { format: 'docx', pages: '{{query.pages}}' },
      { format: 'txt', pages: 2, title: 'T' },
      { format: 'csv', rows: '{{query.rows}}', text: 'id,name' },
      { format: 'csv', text: "id,photo\n1,{{fake.image 400 300 png 'Red, blue'}}" },
      { format: 'pdf', title: 'a\tb', text: 'Windows\r\nlines' },
    ]) expect(problems(file), file.format).toBe('');
  });

  it.each([
    [{ format: 'pdf', width: 100 }, /file\.width: "width" is for png, jpeg and svg/],
    [{ format: 'png', pages: 2 }, /file\.pages: "pages" is for pdf, docx and txt/],
    [{ format: 'pdf', rows: 2 }, /file\.rows: "rows" is for csv/],
    [{ format: 'csv', title: 'T' }, /file\.title: "title" is for pdf, docx and txt/],
    [{ format: 'txt', paper: 'a4' }, /file\.paper: "paper" is for pdf and docx/],
    [{ format: 'csv', rows: 5, bytes: 500 }, /file\.rows: .*"rows" or "bytes", not both/],
    [{ format: 'pdf', pages: DOCUMENT_PAGES_MAX + 1 }, /file\.pages: Use a whole number from 1 to 500/],
    [{ format: 'csv', rows: DOCUMENT_ROWS_MAX + 1 }, /file\.rows: Use a whole number from 1 to 100,000/],
    [{ format: 'pdf', paper: '{{query.paper}}' }, /file\.paper/],
    [{ format: 'pdf', text: 'x'.repeat(DOCUMENT_TEXT_MAX + 1) }, /file\.text/],
    [{ format: 'png', text: 'x'.repeat(IMAGE_TEXT_MAX + 1) }, /file\.text/],
    [{ format: 'pdf', text: 'مرحبا {{query.t}}' }, /file\.text: A pdf file cannot show "م".*docx/],
    [{ format: 'csv', text: 'id,name\n1,Haddad, {{query.name}}' }, /file\.text: Row 1 has 3 values, and the table has 2 columns/],
    [{ format: 'pdf', title: '日本' }, /file\.title: A pdf file cannot show "日"/],
  ])('X1-AC-1: %j is refused with the reason', (file, message) => {
    expect(problems(file)).toMatch(message);
  });
});

describe('X1-AC-8: a document in a response', () => {
  it.each([
    ['pdf', 'application/pdf', '%PDF-'],
    ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'PK'],
    ['csv', 'text/csv; charset=utf-8', 'id,name'],
    ['txt', 'text/plain; charset=utf-8', ''],
  ])('X1-AC-8: %s has its type, length, name, ETag, 304, HEAD and one range', async (format, type, begins) => {
    const url = `${await start({ format, name: 'Report {{params.id}}' })}/doc/7`;
    const response = await fetch(url);
    const body = Buffer.from(await response.arrayBuffer());
    expect([response.status, response.headers.get('content-type'), Number(response.headers.get('content-length'))]).toEqual([200, type, body.length]);
    // The types a browser may show are images only, so a document is always saved.
    expect(response.headers.get('content-disposition')).toBe(`attachment; filename="Report 7.${format}"; filename*=UTF-8''Report%207.${format}`);
    expect(body.toString('latin1').startsWith(begins)).toBe(true);
    expect((await fetch(url, { headers: { 'if-none-match': response.headers.get('etag') ?? '' } })).status).toBe(304);
    expect((await fetch(url, { method: 'HEAD' })).headers.get('content-length')).toBe(String(body.length));
    const part = await fetch(url, { headers: { range: 'bytes=10-' } });
    expect([part.status, Buffer.from(await part.arrayBuffer())]).toEqual([206, body.subarray(10)]);
  });

  it('X1-AC-1: a scenario answers with one, and the wrapper leaves it alone', async () => {
    const { url } = await serve({ ...backend({ format: 'txt', text: 'Hello {{params.id}}' }, { scenarios: { gone: { status: 410, file: { format: 'pdf', text: 'Hello {{params.id}}' } } } }), responses: { success: { data: '{{body}}' } } });
    expect(await text(`${url}/doc/7`)).toBe('Hello 7\n');
    const gone = await fetch(`${url}/doc/7`, { headers: { 'x-mockrain-scenario': 'gone' } });
    expect([gone.status, (await gone.text()).includes(HELLO)]).toEqual([410, true]);
  });

  it('X1-AC-5: the same address gives the same document, another one or each request a new one', async () => {
    const same = await start({ format: 'pdf' });
    expect(await text(`${same}/doc/1`)).toBe(await text(`${same}/doc/1`));
    expect(await text(`${same}/doc/1`)).not.toBe(await text(`${same}/doc/2`));
    const fresh = await start({ format: 'pdf', random: 'each-request' });
    expect(await text(`${fresh}/doc/1`)).not.toBe(await text(`${fresh}/doc/1`));
  });
});

describe('X1-AC-6: values from a request', () => {
  it('X1-AC-6: pages, rows and bytes stay inside the limits', async () => {
    const url = await start({ format: 'pdf', pages: '{{query.pages}}', text: '' });
    for (const [asked, pages] of [['3', 3], ['-5', 1], ['0', 1], ['9e9', 1], ['2.9', 2], ['99999999', DOCUMENT_PAGES_MAX], ['abc', 1]] as const) expect(pagesOf(await text(`${url}/doc/1?pages=${asked}`)), asked).toBe(pages);
    const rows = await start({ format: 'csv', rows: '{{query.rows}}' });
    expect((await text(`${rows}/doc/1?rows=12`)).split('\r\n')).toHaveLength(14);
    const bytes = await start({ format: 'docx', bytes: '{{query.bytes}}' });
    expect((await fetch(`${bytes}/doc/1?bytes=700000`)).headers.get('content-length')).toBe('700000');
    const small = await fetch(`${bytes}/doc/1?bytes=5`);
    expect([small.status, ((await json(small)) as { detail: string }).detail]).toEqual([422, expect.stringMatching(/^This docx file needs [\d,]+ bytes or more/)]);
  });

  it('X1-AC-6: words cannot break out of the document, and a title is one line', async () => {
    const evil = ') Tj ET endstream endobj <script> </w:t> \u0000\u001b';
    const pdf = await start({ format: 'pdf', title: '{{query.t}}\nsecond', text: '{{query.t}}' });
    const file = await text(`${pdf}/doc/1?t=${encodeURIComponent(evil)}`);
    expect(file).not.toContain('<script>');
    expect(file.match(/endstream/g)).toHaveLength(1);
    expect(file).toContain(Buffer.from(') Tj ET endstream endobj <script> </w:t> second').toString('hex').toUpperCase());
  });

  it('X1-AC-6: a value from a request is one cell of a table, whatever is in it', async () => {
    const url = await start({ format: 'csv', text: 'id,name,"Note, {{query.name}}"\n{{params.id}},{{query.name}},"a, {{query.name}}"\n2,Omar' });
    const table = async (name: string): Promise<string> => text(`${url}/doc/7?name=${encodeURIComponent(name)}`);
    expect(await table('Mona')).toBe('id,name,"Note, Mona"\r\n7,Mona,"a, Mona"\r\n2,Omar,\r\n');
    expect(await table('Haddad, "M"\n9,x,y')).toBe('id,name,"Note, Haddad, ""M""\n9,x,y"\r\n7,"Haddad, ""M""\n9,x,y","a, Haddad, ""M""\n9,x,y"\r\n2,Omar,\r\n');
    expect(await table('=1+A1')).toContain("\r\n7,'=1+A1,");
    for (const name of [' =1+A1', '\n=1+A1', '\t@x']) expect(await table(name), JSON.stringify(name)).toMatch(/\r\n7,"?'/);
    // Many long values stay inside the limit of the text.
    const many = await start({ format: 'csv', text: `id\n${Array.from({ length: 1000 }, () => '{{query.name}}').join('\n')}` });
    expect((await text(`${many}/doc/1?name=${'x'.repeat(5000)}`)).length).toBeLessThan(DOCUMENT_TEXT_MAX + 3000);
    expect(Array.from(Buffer.from(await text(`${many}/doc/1?name=${encodeURIComponent('😀'.repeat(1500))}`), 'latin1').toString()).length).toBeLessThan(DOCUMENT_TEXT_MAX + 3000);
  });

  it('X1-AC-6: a long value without letters is not read again for each cell', async () => {
    const rows = Array.from({ length: 1000 }, () => '{{body.name}}').join('\n');
    const url = await start({ format: 'csv', text: `id\n${rows}` }, { method: 'POST' });
    const from = performance.now();
    const response = await fetch(`${url}/doc/1`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: '\u007f'.repeat(900_000) }) });
    expect(response.status).toBe(200);
    expect(performance.now() - from).toBeLessThan(1000);
  });

  it('X1-AC-7: letters that a PDF cannot show are a 422, and DOCX and TXT take them', async () => {
    const pdf = await fetch(`${await start({ format: 'pdf', text: '{{query.t}}' })}/doc/1?t=${encodeURIComponent('مرحبا')}`);
    expect([pdf.status, ((await json(pdf)) as { detail: string }).detail]).toEqual([422, expect.stringContaining('cannot show "م"')]);
    for (const format of ['docx', 'txt']) expect((await fetch(`${await start({ format, text: '{{query.t}}' })}/doc/1?t=${encodeURIComponent('مرحبا')}`)).status, format).toBe(200);
  });

  it('X1-AC-6: other requests are answered while many long documents are made', async () => {
    const url = await start({ format: 'pdf', pages: DOCUMENT_PAGES_MAX, random: 'each-request' });
    const files = Promise.all(Array.from({ length: 20 }, async () => (await fetch(`${url}/doc/1`)).status));
    let [done, slowest] = [false, 0];
    void files.then(() => (done = true));
    while (!done) {
      const at = performance.now();
      expect((await fetch(`${url}/__health`)).status).toBe(200);
      slowest = Math.max(slowest, performance.now() - at);
    }
    expect(new Set(await files)).toEqual(new Set([200]));
    expect(slowest).toBeLessThan(1000);
  }, 60_000);
});

describe('X1-AC-9: {{fake.document}} gives an address of a document', () => {
  const one = (value: string, more: Partial<PlaceholderContext> = {}): unknown => fill(value, { now: () => new Date(0), uuid: () => 'u', seq: () => 1, rng: new Rng('links'), ...more });
  const colour = new Rng('links').hex(6);

  it('X1-AC-9: takes the pages or rows, a format and words', () => {
    expect(one('{{fake.document}}')).toBe(`/__placeholder/document-1.pdf?c=${colour}`);
    expect(one('{{fake.document 3}}')).toBe(`/__placeholder/document-3.pdf?c=${colour}`);
    expect(one("{{fake.document 3 docx 'Invoice | 7'}}", { origin: 'http://h:1' })).toBe(`http://h:1/__placeholder/document-3.docx?c=${colour}&t=Invoice%20%7C%207`);
    expect(one('{{fake.document csv}}')).toBe(`/__placeholder/document-100.csv?c=${colour}`);
    expect(one('{{fake.document 9999 pdf params.id}}', { params: { id: 'A 1' } })).toBe(`/__placeholder/document-500.pdf?c=${colour}&t=A%201`);
  });

  it.each(['{{fake.document png}}', '{{fake.image pdf}}', '{{fake.document 1 2 pdf}}', '{{fake.document 3 pdf a b}}'])('X1-AC-9: %s is not a value', (value) => {
    expect(one(value)).toBeNull();
  });

  it('X1-AC-9: the address opens and has the words as its title', async () => {
    const { url } = await serve({ name: 'links', endpoints: [{ id: 'one', type: 'static', method: 'GET', path: '/one/:id', body: { pdf: '{{fake.document 4 pdf params.id}}', csv: "{{fake.document 5 csv 'id,price'}}" } }] });
    const links = (await json(await fetch(`${url}/one/Hello%207`))) as { pdf: string; csv: string };
    const pdf = await text(links.pdf);
    expect([pagesOf(pdf), pdf.includes(HELLO)]).toEqual([4, true]);
    const csv = await fetch(links.csv);
    expect([csv.headers.get('content-type'), (await csv.text()).split('\r\n').length]).toEqual(['text/csv; charset=utf-8', 7]);
    expect((await fetch(`${url}/__placeholder/document-1.exe`)).status).toBe(404);
  });
});

describe('X1-AC-10: what describes a backend knows documents', () => {
  it('X1-AC-10: OpenAPI and the types tell text from other files', () => {
    const definition = BackendSchema.parse({ name: 'd', https: false, endpoints: [
      { id: 'invoice', type: 'static', method: 'GET', path: '/invoice', file: { format: 'pdf' } },
      { id: 'table', type: 'static', method: 'GET', path: '/table', file: { format: 'csv' } },
    ] });
    const paths = buildOpenApi(definition).paths as Record<string, { get: { responses: Record<string, { content: unknown }> } }>;
    expect(paths['/invoice']?.get.responses['200']?.content).toEqual({ 'application/pdf': { schema: { type: 'string', format: 'binary' } } });
    expect(paths['/table']?.get.responses['200']?.content).toEqual({ 'text/csv': { schema: { type: 'string' } } });
    const types = generateTypes(definition);
    expect(types).toContain('export type InvoiceResponse = Blob;');
    expect(types).toContain('export type TableResponse = string;');
  });
});
