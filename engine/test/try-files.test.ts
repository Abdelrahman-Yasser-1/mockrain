import { afterEach, describe, expect, it } from 'vitest';

import type { Engine } from '../src/engine.ts';
import type { BackendInput } from '../src/schema.ts';
import type { TryReply } from '../src/shared/admin-api.ts';
import { tryIt } from '../src/try-it.ts';

import { serve, stopAll } from './helpers.ts';

afterEach(stopAll);

type Endpoint = NonNullable<BackendInput['endpoints']>[number];
const route = (file: Record<string, unknown>, more: Record<string, unknown> = {}): Endpoint => ({ id: 'file', type: 'static', method: 'GET', path: '/file', file, ...more }) as Endpoint;

/** What Send gets from this route: over the port as on this computer, or in process as on a team server. */
async function send(endpoint: Endpoint, way: 'port' | 'process' = 'port', path = '/file') {
  const { backend, url } = await serve({ name: 'sends', endpoints: [endpoint] });
  const engine = (way === 'port' ? backend.engine : Object.assign(Object.create(backend.engine) as Engine, { publicPrefix: '/b/x' })) as Engine;
  const answer = await tryIt(engine, url, { method: 'GET', path });
  return { reply: answer.body as TryReply, url };
}

describe.each(['port', 'process'] as const)('X2-AC-1: what Send gets for a file, through the %s', (way) => {
  it('X2-AC-1: a picture comes with its bytes, its name and its size', async () => {
    const { reply, url } = await send(route({ format: 'png', width: 40, height: 30, name: 'red shoes' }), way);
    const bytes = Buffer.from(await (await fetch(`${url}/file`)).arrayBuffer());
    expect(reply).toMatchObject({ status: 200, contentType: 'image/png', body: '', file: { name: 'red shoes.png', size: bytes.length } });
    expect(Buffer.from(reply.file?.base64 ?? '', 'base64').equals(bytes)).toBe(true);
  });

  it.each(['//[', '//', '/\\[', '/\t/[', '//a:99999/x'])('X2-AC-1: Send refuses the path %j, which no URL can read', async (path) => {
    const { reply } = await send(route({ format: 'png' }), way, path);
    expect(reply).toMatchObject({ status: 400, detail: 'That path cannot be tried.' });
  });

  it('X2-AC-1: a document comes with its name and size, and without its bytes', async () => {
    const { reply } = await send(route({ format: 'pdf', name: 'Rechnung für {{query.who}}' }), way, '/file?who=M%C3%B6na');
    expect(reply).toMatchObject({ contentType: 'application/pdf', body: '', file: { name: 'Rechnung für Möna.pdf' } });
    expect(reply.file?.size).toBeGreaterThan(500);
    expect(reply.file).not.toHaveProperty('base64');
  });

  it('X2-AC-1: a table keeps its text to read', async () => {
    const { reply } = await send(route({ format: 'csv', text: 'id,name\n1,Mona' }), way);
    expect(reply).toMatchObject({ body: 'id,name\r\n1,Mona\r\n', file: { name: 'document.csv', size: 17 } });
  });

  it('X2-AC-1: a file of 40 MB says its name and size, and its bytes stay behind', async () => {
    const { reply } = await send(route({ format: 'jpeg', width: 20, height: 20, bytes: 40_000_000 }), way);
    expect(reply).toMatchObject({ status: 200, body: '', file: { name: 'image.jpg', size: 40_000_000 } });
    expect(reply.file).not.toHaveProperty('base64');
  });

  it('JSON is no file', async () => {
    const { reply } = await send({ id: 'file', type: 'static', method: 'GET', path: '/file', body: { ok: true } } as Endpoint, way);
    expect(reply).toMatchObject({ body: '{"ok":true}' });
    expect(reply).not.toHaveProperty('file');
  });
});

it('X2-AC-1: a download that stops in the middle still says so', async () => {
  const { backend, url } = await serve({ name: 'sends', endpoints: [route({ format: 'pdf', bytes: 1_000_000 }, { faults: { dropRate: 1 } })] });
  const answer = await tryIt(backend.engine, url, { method: 'GET', path: '/file' });
  expect([answer.status, JSON.stringify(answer.body)]).toEqual([502, expect.stringContaining('closed the connection')]);
});
