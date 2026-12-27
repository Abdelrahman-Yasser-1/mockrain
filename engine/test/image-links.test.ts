import { afterEach, describe, expect, it } from 'vitest';

import { placeholderSvg } from '../src/fake.ts';
import { Rng } from '../src/import/generate.ts';
import { fill, type PlaceholderContext } from '../src/placeholders.ts';

import { json, serve, stopAll } from './helpers.ts';

afterEach(stopAll);

const context = (more: Partial<PlaceholderContext> = {}): PlaceholderContext => ({ now: () => new Date(0), uuid: () => 'u', seq: () => 1, rng: new Rng('links'), ...more });
const one = (text: string, more: Partial<PlaceholderContext> = {}): unknown => fill(text, context(more));

describe('X1-AC-9: {{fake.image}} gives an address of an image', () => {
  it('X1-AC-9: the old forms give the same address and use the same random value', () => {
    const rng = new Rng('links');
    const colour = rng.hex(6);
    const next = rng.int(0, 1e6);
    expect(one('{{fake.image}}')).toBe(`/__placeholder/400x300.svg?c=${colour}`);
    expect(one('{{fake.image 640 480}}')).toBe(`/__placeholder/640x480.svg?c=${colour}`);
    expect(one('{{ fake.image 5 99999 }}')).toBe(`/__placeholder/16x2000.svg?c=${colour}`);
    expect(one('{{fake.image 640 480}} {{random.int 0 1000000}}')).toBe(`/__placeholder/640x480.svg?c=${colour} ${String(next)}`);
    expect(one('{{fake.image 640 480 png}} {{random.int 0 1000000}}')).toBe(`/__placeholder/640x480.png?c=${colour} ${String(next)}`);
  });

  it('X1-AC-9: takes a format and words, in quotes or from the request', () => {
    const params = { id: 'A&B #7/é' };
    expect(one("{{fake.image 400 300 jpeg 'Red | shoes'}}", { origin: 'http://h:1', prefix: '/b/x' })).toMatch(/^http:\/\/h:1\/b\/x\/__placeholder\/400x300\.jpeg\?c=[0-9a-f]{6}&t=Red%20%7C%20shoes$/);
    expect(one('{{fake.image 400 300 png params.id}}', { params })).toMatch(/&t=A%26B%20%237%2F%C3%A9$/);
    expect(one('{{fake.image png}}')).toMatch(/400x300\.png/);
    expect(one("{{fake.image 400 300 png ''}}")).toMatch(/&t=$/);
    // A value that is missing writes nothing, and half a letter does not stop the answer.
    expect(one('{{fake.image 400 300 png params.no}}', { params })).toMatch(/&t=$/);
    expect(one('{{fake.image 400 300 png params.id}}', { params: { id: 'a\ud800' } })).toMatch(/&t=a%EF%BF%BD$/);
    expect(String(one('{{fake.image 400 300 png params.id}}', { params: { id: 'x'.repeat(9000) } })).length).toBeLessThan(600);
  });

  it.each(['{{fake.image 400 300 gif}}', '{{fake.image 1 2 3 png}}', '{{fake.image 400 300 png a b}}', "{{fake.image 400 300 png 'a}}", '{{fake.image 400 300 png __proto__.x}}', "{{fake.name 'x'}}", '{{fake.word png}}'])('X1-AC-9: %s is not a value', (text) => {
    expect(one(text)).toBeNull();
  });
});

describe('X1-AC-9: the address of an image', () => {
  const start = () => serve({ name: 'links', endpoints: [{ id: 'one', type: 'static', method: 'GET', path: '/one/:id', body: { old: '{{fake.image 320 200}}', made: '{{fake.image 320 200 png params.id}}' } }] });

  it('X1-AC-9: the old address shows the same picture as before', async () => {
    const { url } = await start();
    const response = await fetch(`${url}/__placeholder/320x200.svg?c=336699`);
    expect(await response.text()).toBe(placeholderSvg(320, 200, '336699'));
    expect(response.headers.get('content-disposition')).toBeNull();
  });

  it('X1-AC-9: the address in an answer opens, in the format and the size that it says', async () => {
    const { url } = await start();
    const { old, made } = (await json(await fetch(`${url}/one/Shoes`))) as { old: string; made: string };
    expect((await fetch(old)).headers.get('content-type')).toBe('image/svg+xml');
    const picture = await fetch(made);
    const bytes = Buffer.from(await picture.arrayBuffer());
    expect([picture.status, picture.headers.get('content-type'), bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([200, 'image/png', 320, 200]);
    expect(Number(picture.headers.get('content-length'))).toBe(bytes.length);
    expect((await fetch(made, { headers: { 'if-none-match': picture.headers.get('etag') ?? '' } })).status).toBe(304);
    const head = await fetch(made, { method: 'HEAD' });
    expect([head.headers.get('content-length'), (await head.arrayBuffer()).byteLength]).toEqual([String(bytes.length), 0]);
    expect(Buffer.from(await (await fetch(made.replace('t=Shoes', 't=Boots'))).arrayBuffer())).not.toEqual(bytes);
    expect((await fetch(`${url}/__placeholder/320x200.jpeg`)).headers.get('content-type')).toBe('image/jpeg');
  });

  it('X1-AC-9: words from an address are text: they are not run, and are not filled in', async () => {
    const { url } = await start();
    const svg = await (await fetch(`${url}/__placeholder/900x200.svg?t=${encodeURIComponent('<script>{{uuid}}')}`)).text();
    expect(svg).toContain('&lt;script&gt;{{uuid}}');
    expect(svg).not.toContain('<script>');
    const arabic = await fetch(`${url}/__placeholder/320x200.png?t=${encodeURIComponent('مرحبا')}`);
    expect(arabic.status).toBe(422);
    expect(JSON.stringify(await json(arabic))).toContain('cannot draw');
    for (const path of ['320x200.gif', '320x200.pdf', '1x200.png', '99999x200.png', '320x200.png/x']) expect((await fetch(`${url}/__placeholder/${path}`)).status, path).toBe(404);
  });
});
