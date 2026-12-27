import { request } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';

import type { StartOptions } from '../src/app.ts';
import { IMAGE_PIXELS_MAX, IMAGE_SIDE_MAX, IMAGE_TEXT_MAX } from '../src/files/limits.ts';
import { sendInProcess } from '../src/runner/send.ts';
import type { BackendInput } from '../src/schema.ts';
import { tryIt } from '../src/try-it.ts';

import { json, serve, stopAll } from './helpers.ts';

afterEach(stopAll);

type Endpoint = NonNullable<BackendInput['endpoints']>[number];
const svg = { format: 'svg' as const };
const pic = (file: Record<string, unknown>, extra: Record<string, unknown> = {}): Endpoint => ({ id: 'pic', type: 'static', method: 'GET', path: '/pic/:id', file: { ...svg, ...file }, ...extra }) as Endpoint;
const start = async (endpoint: Endpoint, more: Partial<BackendInput> = {}, options: StartOptions = {}) => serve({ name: 'files', endpoints: [endpoint], ...more }, options);
const sizeOf = (text: string): string => /width="(\d+)" height="(\d+)"/.exec(text)?.slice(1).join('x') ?? '';

/** A request whose connection may be cut: what arrived, and whether it was all. */
const raw = (url: string): Promise<{ length: number; got: number; complete: boolean }> =>
  new Promise((done) => {
    const req = request(url, (res) => {
      let got = 0;
      res.on('data', (chunk: Buffer) => (got += chunk.length));
      res.on('error', () => undefined);
      res.on('close', () => done({ length: Number(res.headers['content-length']), got, complete: res.complete }));
    });
    req.on('error', () => done({ length: 0, got: 0, complete: false }));
    req.end();
  });

describe('X1-AC-1: a response that is a file', () => {
  it('X1-AC-1: the fixed route sends the image, with its status and the headers of the route', async () => {
    const { url } = await start(pic({ width: 300, height: 200 }, { status: 201, headers: { 'x-one': '{{params.id}}', 'cache-control': 'max-age=60' } }), { responses: { headers: { 'x-all': 'yes' } } });
    const response = await fetch(`${url}/pic/7`);
    expect(response.status).toBe(201);
    expect(response.headers.get('content-type')).toBe('image/svg+xml');
    expect([response.headers.get('x-one'), response.headers.get('x-all'), response.headers.get('cache-control')]).toEqual(['7', 'yes', 'max-age=60']);
    expect(sizeOf(await response.text())).toBe('300x200');
  });

  it('X1-AC-1: a scenario of a table route sends one too, with an error status, and the wrapper leaves both alone', async () => {
    const wrapper = { responses: { success: { ok: true, data: '{{body}}' } } };
    const list = { id: 'list', type: 'crud', action: 'list', collection: 'rows', method: 'GET', path: '/rows', scenarios: { photo: { file: { ...svg, width: 40, height: 30 } }, broken: { status: 503, file: svg } } } as Endpoint;
    const { url } = await start(list, { ...wrapper, collections: [{ name: 'rows', fields: [] }] });
    const photo = await fetch(`${url}/rows`, { headers: { 'x-mockrain-scenario': 'photo' } });
    expect([photo.status, sizeOf(await photo.text())]).toEqual([200, '40x30']);
    const broken = await fetch(`${url}/rows`, { headers: { 'x-mockrain-scenario': 'broken' } });
    expect([broken.status, broken.headers.get('content-type')]).toEqual([503, 'image/svg+xml']);
    expect(await json(await fetch(`${url}/rows`))).toMatchObject({ ok: true });
  });
});

describe('X1-AC-5: the same address gives the same file', () => {
  it('X1-AC-5: the look and the made-up words stay for one address, also after a restart, and differ for another', async () => {
    const endpoint = pic({ text: '{{fake.name}} {{uuid}}' });
    const get = async (url: string, path: string): Promise<string> => (await fetch(url + path)).text();
    const { url } = await start(endpoint);
    const first = await get(url, '/pic/1?a=1&b=2');
    expect(await get(url, '/pic/1?b=2&a=1')).toBe(first);
    expect(await get(url, '/pic/2?a=1&b=2')).not.toBe(first);
    expect(await get((await start(endpoint)).url, '/pic/1?a=1&b=2')).toBe(first);
  });

  it('X1-AC-5: each-request gives a new one each time, and test mode repeats the series', async () => {
    const endpoint = pic({ random: 'each-request', text: '{{fake.name}}' });
    const three = async (options: StartOptions): Promise<string[]> => {
      const { url } = await start(endpoint, {}, options);
      const got: string[] = [];
      for (let index = 0; index < 3; index += 1) got.push(await (await fetch(`${url}/pic/1`)).text());
      return got;
    };
    const usual = await three({});
    expect(new Set(usual).size).toBe(3);
    const tested = await three({ testMode: true });
    expect(new Set(tested).size).toBe(3);
    expect(await three({ testMode: true })).toEqual(tested);
  });
});

describe('X1-AC-6: values from the request', () => {
  const sized = pic({ width: '{{query.w}}', height: '{{query.h}}' });

  it('X1-AC-6: a size is a number inside the limits, or the usual one', async () => {
    const { url } = await start(sized);
    const size = async (query: string): Promise<string> => sizeOf(await (await fetch(`${url}/pic/1?${query}`)).text());
    expect(await size('w=320&h=200')).toBe('320x200');
    expect(await size('w=320.9&h=-5')).toBe('320x1');
    expect(await size(`w=99999999&h=10`)).toBe(`${String(IMAGE_SIDE_MAX)}x10`);
    for (const wrong of ['', 'w=&h=', 'w=abc&h=1e3', 'w=0x10&h=NaN', 'w=Infinity&h=%00', 'w[]=4&h={}']) expect(await size(wrong), wrong).toBe('800x600');
  });

  it('X1-AC-6: too many pixels make the picture smaller and keep its shape', async () => {
    const { url } = await start(sized);
    const [width = 0, height = 0] = sizeOf(await (await fetch(`${url}/pic/1?w=8000&h=4000`)).text()).split('x').map(Number);
    expect(width * height).toBeLessThanOrEqual(IMAGE_PIXELS_MAX);
    expect(width * height).toBeGreaterThan(IMAGE_PIXELS_MAX * 0.99);
    expect(width / height).toBeCloseTo(2, 2);
  });

  it('X1-AC-6: text cannot break out of the SVG, and is cut when it is long', async () => {
    const { url } = await start(pic({ text: '{{query.t}}', width: 4000 }));
    const text = async (value: string): Promise<string> => (await fetch(`${url}/pic/1?t=${encodeURIComponent(value)}`)).text();
    const hostile = await text(`</text><script>alert(1)</script>&"'<!--]]>\u0000\u0008\uFFFE`);
    expect(hostile).not.toMatch(/<script|<!--|]]>/);
    expect(hostile).not.toMatch(/[\u0000-\u0008\uFFFE]/);
    expect(hostile).toContain('&lt;script&gt;');
    expect((await text('x'.repeat(5000))).match(/x/g)?.length).toBeLessThan(IMAGE_TEXT_MAX + 50);
  });

  it('X1-AC-6: a long name is cut between two letters, never inside one', async () => {
    const { url } = await start(pic({ name: '{{query.name}}' }));
    for (const start of ['', 'a', 'ab']) {
      const response = await fetch(`${url}/pic/1?name=${encodeURIComponent(start + '😀'.repeat(150))}`);
      expect(response.status).toBe(200);
      expect(decodeURIComponent(response.headers.get('content-disposition')?.split("UTF-8''")[1] ?? '')).toMatch(/^a?b?😀+\.svg$/u);
    }
  });

  it('X1-AC-6: the name of the file cannot end a header or choose the format', async () => {
    const { url } = await start(pic({ name: 'photo-{{query.n}}' }));
    const response = await fetch(`${url}/pic/1?n=${encodeURIComponent('../a"\r\nx-evil: 1.html')}`);
    expect(response.headers.get('x-evil')).toBeNull();
    expect(response.headers.get('content-disposition')).toMatch(/^attachment; filename="[^"]*\.svg"; filename\*=UTF-8''[^"/]*\.svg$/);
  });
});

describe('X1-AC-8: the file over HTTP', () => {
  it('X1-AC-8: type, length, ETag, the safe headers, 304 and HEAD', async () => {
    const { url } = await start(pic({}, { headers: { 'content-type': 'text/html', 'content-length': '3' } }));
    const response = await fetch(`${url}/pic/1`);
    const body = Buffer.from(await response.arrayBuffer());
    const headers = response.headers;
    expect(headers.get('content-type')).toBe('image/svg+xml');
    expect(headers.get('content-length')).toBe(String(body.length));
    expect(headers.get('accept-ranges')).toBe('bytes');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('content-security-policy')).toContain('sandbox');
    expect(headers.get('content-disposition')).toMatch(/^attachment; filename="image\.svg"/);
    const etag = headers.get('etag') ?? '';
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/);
    expect((await fetch(`${url}/pic/1`, { headers: { 'if-none-match': `"x", ${etag}` } })).status).toBe(304);
    const head = await fetch(`${url}/pic/1`, { method: 'HEAD' });
    expect([head.status, head.headers.get('content-length'), head.headers.get('etag'), (await head.arrayBuffer()).byteLength]).toEqual([200, String(body.length), etag, 0]);
  });

  it('X1-AC-8: one range is answered, a wrong one is a 416, and a file that is new each time has none', async () => {
    const { url } = await start(pic({ bytes: 5000 }));
    const whole = Buffer.from(await (await fetch(`${url}/pic/1`)).arrayBuffer());
    const part = await fetch(`${url}/pic/1`, { headers: { range: 'bytes=100-4899' } });
    expect([part.status, part.headers.get('content-range'), part.headers.get('content-length')]).toEqual([206, 'bytes 100-4899/5000', '4800']);
    expect(Buffer.from(await part.arrayBuffer()).equals(whole.subarray(100, 4900))).toBe(true);
    const beyond = await fetch(`${url}/pic/1`, { headers: { range: 'bytes=5000-' } });
    expect([beyond.status, beyond.headers.get('content-range')]).toEqual([416, 'bytes */5000']);
    expect((await fetch(`${url}/pic/1`, { headers: { range: 'bytes=0-9', 'if-range': '"other"' } })).status).toBe(200);
    const fresh = await start(pic({ random: 'each-request' }));
    const again = await fetch(`${fresh.url}/pic/1`, { headers: { range: 'bytes=0-9' } });
    expect([again.status, again.headers.get('accept-ranges'), again.headers.get('cache-control')]).toEqual([200, 'none', 'no-store']);
  });

  it('X1-AC-8: a dropped connection stops in the middle of the file', async () => {
    const { url } = await start(pic({ bytes: 3_000_000 }), { faults: { dropRate: 1 } });
    const cut = await raw(`${url}/pic/1`);
    expect(cut).toEqual({ length: 3_000_000, got: 1_500_000, complete: false });
  });

  it('X1-AC-8: a slow download takes its time and arrives whole', async () => {
    const { url } = await start(pic({ bytes: 60_000 }), { network: { preset: 'custom', downloadKbps: 1600 } });
    const from = performance.now();
    expect((await (await fetch(`${url}/pic/1`)).arrayBuffer()).byteLength).toBe(60_000);
    expect(performance.now() - from).toBeGreaterThan(200);
  });
});

describe('X1-AC-6: many large images at once', () => {
  it('X1-AC-6: other requests are answered while they are made', async () => {
    const { url } = await start(pic({ format: 'jpeg', width: 4000, height: 3000, style: 'gradient' }));
    let making = true;
    const images = Promise.all(Array.from({ length: 4 }, async (_, index) => (await fetch(`${url}/pic/${String(index)}`)).arrayBuffer())).finally(() => (making = false));
    const waits: number[] = [];
    while (making) {
      const from = performance.now();
      expect((await fetch(`${url}/__health`)).status).toBe(200);
      waits.push(performance.now() - from);
    }
    for (const image of await images) expect(image.byteLength).toBeGreaterThan(100_000);
    // One image takes some hundred milliseconds, so without turns there would be time for a few answers only.
    expect(waits.length).toBeGreaterThan(10);
    expect(waits.sort((a, b) => a - b)[Math.floor(waits.length / 2)]).toBeLessThan(200);
  }, 60_000);
});

describe('X1-AC-8: a header that cannot be sent', () => {
  it.each([['a file', { file: svg }], ['a body', { body: { some: 'text' } }]])('X1-AC-8: gives a 500 for %s, also when the connection should drop', async (_name, what) => {
    const { url } = await start({ id: 'pic', type: 'static', method: 'GET', path: '/pic/:id', headers: { 'x-name': '{{params.id}}' }, ...what } as Endpoint, { faults: { dropRate: 1 } });
    expect((await fetch(`${url}/pic/${encodeURIComponent('مرحبا')}`)).status).toBe(500);
    expect((await fetch(`${url}/__health`)).status).toBe(200);
  });

  it('X1-AC-8: an address that is no address closes the connection and nothing else', async () => {
    const { url } = await start(pic({}));
    const { hostname, port } = new URL(url);
    const closed = await new Promise<boolean>((done) => {
      const req = request({ hostname, port, path: '//' }, (res) => res.resume().on('end', () => done(false)));
      req.on('error', () => done(true));
      req.end();
    });
    expect(closed).toBe(true);
    expect((await fetch(`${url}/__health`)).status).toBe(200);
  });
});

describe('X1-AC-10: the places that read a response', () => {
  it('X1-AC-10: the log keeps the type and the size, never the bytes', async () => {
    const { url, backend } = await start(pic({ bytes: 9000 }));
    await (await fetch(`${url}/pic/1`)).arrayBuffer();
    const entry = backend.engine.requests.snapshot().at(-1);
    expect(entry?.res).toEqual({ body: undefined, headers: expect.objectContaining({ 'content-type': 'image/svg+xml', 'content-length': '9000' }) as unknown });
  });

  it('X1-AC-10: a draft test gives the file and its size is in the history', async () => {
    const { url, backend } = await start(pic({}));
    const admin = await fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin/drafts`, { method: 'POST', headers: { authorization: `Bearer ${backend.admin.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ endpointId: 'pic', scenario: { file: { ...svg, bytes: 4321 } } }) });
    const { token, header } = (await admin.json()) as { token: string; header: string };
    expect((await (await fetch(`${url}/pic/1`, { headers: { [header]: token } })).arrayBuffer()).byteLength).toBe(4321);
    const kept = (await (await fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin/runner/history`, { headers: { authorization: `Bearer ${backend.admin.token}` } })).json()) as Record<string, unknown>;
    expect(JSON.stringify(kept)).toContain('"size":4321');
  });

  it('X1-AC-10: on a team server, Requests gets the bytes and a route says what it sent', async () => {
    const { backend } = await start(pic({ bytes: 4321 }), {}, { mounted: { prefix: '/b/x' } });
    const sent = await sendInProcess(backend.engine, { method: 'GET', url: 'http://team.example/b/x/pic/1', headers: [] });
    expect(sent.size).toBe(4321);
    expect(sent.headers).toContainEqual({ name: 'content-type', value: 'image/svg+xml' });
    expect((await tryIt(backend.engine, '', { method: 'GET', path: '/pic/1' })).body).toMatchObject({ status: 200, contentType: 'image/svg+xml', file: { name: 'image.svg', size: 4321 } });
  });
});
