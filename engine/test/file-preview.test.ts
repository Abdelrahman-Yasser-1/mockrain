import { afterEach, describe, expect, it } from 'vitest';

import type { StartOptions } from '../src/app.ts';
import { ADMIN_ROLE_TABLE } from '../src/roles.ts';
import type { BackendInput } from '../src/schema.ts';
import type { FilePreview, RequestEntry } from '../src/shared/admin-api.ts';

import { serve, stopAll } from './helpers.ts';

afterEach(stopAll);

type File = Record<string, unknown>;
const route = (more: File = {}) => ({ id: 'file', type: 'static', method: 'GET', path: '/file/:id', ...more });

async function open(endpoint: File = route(), more: Partial<BackendInput> = {}, options: StartOptions = {}) {
  const { backend, url } = await serve({ name: 'previews', endpoints: [endpoint], ...more } as BackendInput, options);
  const call = async <T,>(method: string, path: string, body?: unknown) => {
    const response = await fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin${path}`, {
      method,
      headers: { authorization: `Bearer ${backend.admin.token}`, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, json: (await response.json()) as T };
  };
  const preview = async (file: File, path = '/file/7') => (await call<FilePreview>('POST', '/files/preview', { endpointId: 'file', method: 'GET', path, file })).json;
  return { call, preview, url };
}

describe('X2-AC-1: the preview of a file', () => {
  it.each([{ format: 'png' }, { format: 'svg', text: 'Order {{params.id}}, {{query.who}}' }, { format: 'jpeg', style: 'initials', width: '{{query.w}}' }])('X2-AC-1: $format is the picture that a call to the same address gets', async (file) => {
    const { preview, url } = await open(route({ file }), { basePath: '/v1' });
    const path = '/v1/file/7?w=90&who=Mona';
    const sent = await fetch(`${url}${path}`);
    const bytes = Buffer.from(await sent.arrayBuffer());
    const shown = await preview(file, path);
    expect(shown).toMatchObject({ problems: [], file: { contentType: sent.headers.get('content-type'), size: bytes.length } });
    expect(shown.file?.base64).toBe(bytes.toString('base64'));
  });

  it('X2-AC-1: says the name and the width and height of an image', async () => {
    const { preview } = await open();
    expect((await preview({ format: 'png' })).file).toMatchObject({ name: 'image.png', contentType: 'image/png', width: 800, height: 600 });
    expect((await preview({ format: 'jpeg', style: 'initials', name: 'Mona' })).file).toMatchObject({ name: 'Mona.jpg', width: 256, height: 256 });
  });

  it.each([
    [{ format: 'pdf', pages: 3 }, { name: 'document.pdf', pages: 3 }],
    [{ format: 'pdf', text: 'line\n'.repeat(200) }, { pages: 5 }],
    [{ format: 'docx' }, { name: 'document.docx', pages: 1 }],
    [{ format: 'txt', pages: 2 }, { name: 'document.txt', pages: 2 }],
    [{ format: 'csv' }, { name: 'document.csv', rows: 100 }],
    [{ format: 'csv', text: 'id\n1\n2' }, { rows: 2 }],
  ])('X2-AC-1: says how long the document %j is', async (file, facts) => {
    const { preview } = await open();
    const shown = await preview(file);
    expect(shown).toMatchObject({ problems: [], file: facts });
    expect(shown.file?.size).toBeGreaterThan(0);
    expect(shown.file).not.toHaveProperty('base64');
  });

  it('X2-AC-1: a file with an exact length says that length, and the picture comes without its filling', async () => {
    const { preview } = await open();
    const { file } = await preview({ format: 'png', width: 20, height: 20, bytes: 400_000_000 });
    expect(file?.size).toBe(400_000_000);
    expect(file?.base64?.length).toBeLessThan(5_000);
    // What fills it up has no pages or rows of its own to count.
    expect(await preview({ format: 'txt', bytes: 5_000 })).not.toHaveProperty('file.pages');
    expect(await preview({ format: 'csv', bytes: 5_000 })).not.toHaveProperty('file.rows');
  });

  it('X2-AC-1: leaves no trace: no request in the log, and the counter stands still', async () => {
    const { call, preview, url } = await open(route({ body: { n: '{{seq}}' }, faults: { dropRate: 1 }, latency: { fixedMs: 60_000 }, auth: 'bearer' }));
    const first = (await preview({ format: 'svg', text: 'Call {{seq}}' })).file?.base64 ?? '';
    expect(Buffer.from(first, 'base64').toString()).toContain('Call 1<');
    expect((await preview({ format: 'svg', text: 'Call {{seq}}' })).file?.base64).toBe(first);
    expect((await call<RequestEntry[]>('GET', '/requests')).json).toEqual([]);
    expect(url).toContain('127.0.0.1');
  });
});

describe('X2-AC-2: what is wrong, and with which field', () => {
  it.each([
    [{ format: 'png', width: 9000 }, 'width', /from 1 to 8,000/],
    [{ format: 'png', width: 8000, height: 8000 }, 'width', /at most 12,000,000 pixels/],
    [{ format: 'png', colors: ['#112233', 'red'] }, 'colors', /looks like/],
    [{ format: 'png', text: 'سلام' }, 'text', /cannot draw/],
    [{ format: 'pdf', title: 'سلام' }, 'title', /cannot show/],
    [{ format: 'csv', text: 'a\n1,2' }, 'text', /Row 1 has 2 values/],
    [{ format: 'png', bytes: 5 }, 'bytes', /bytes or more/],
    [{ format: 'png', text: '{{query.q}}' }, 'text', /cannot draw/],
    [{ format: 'pdf', title: '{{query.q}}' }, 'title', /cannot show/],
    [{ format: 'csv', rows: 100_000, text: Array.from({ length: 50 }, (_, at) => `email${String(at)}`).join(',') }, 'rows', /longer than/],
    [{ format: 'gif' }, 'format', /./],
  ])('X2-AC-2: %j', async (file, field, message) => {
    const { preview } = await open();
    const { problems, file: made } = await preview(file, `/file/7?q=${encodeURIComponent('سلام')}`);
    expect(made).toBeUndefined();
    expect(problems[0]).toEqual({ field, message: expect.stringMatching(message) as string });
  });

  it.each(['//[', '//', '//evil.test/x', '/\\[', '/\t/[', '//a:99999/x', 'file/7', ''])('X2-AC-1: refuses the path %j, which is no address of this backend', async (path) => {
    const { call } = await open();
    const refused = await call<{ detail: string }>('POST', '/files/preview', { endpointId: 'file', path, file: { format: 'png' } });
    expect(refused.status).toBe(400);
    expect(refused.json.detail).toContain('with the path of a call to this endpoint');
  });

  it.each(['/file/7?q=[', '/file/[', '/file/a%2Fb', '/file/%'])('X2-AC-1: takes the path %j, which an app can call', async (path) => {
    const { preview } = await open();
    expect(await preview({ format: 'png' }, path)).toMatchObject({ problems: [], file: { contentType: 'image/png' } });
  });

  it('refuses a call that is not one, and a route that is not there', async () => {
    const { call } = await open();
    expect((await call('POST', '/files/preview', { file: { format: 'png' } })).status).toBe(400);
    expect((await call('POST', '/files/preview', { endpointId: 'gone', path: '/x', file: { format: 'png' } })).status).toBe(404);
  });

  it('is open to everybody who can read the backend', () => {
    expect(ADMIN_ROLE_TABLE['POST /files/preview']).toBe('viewer');
  });
});
