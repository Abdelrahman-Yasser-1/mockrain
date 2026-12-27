import { afterEach, describe, expect, it } from 'vitest';

import { FILE_BYTES_MAX, IMAGE_SIDE_MAX, IMAGE_TEXT_MAX } from '../src/files/limits.ts';
import { DefinitionError, parseBackend, type BackendInput } from '../src/schema.ts';

import { serve, stopAll } from './helpers.ts';

afterEach(stopAll);

const png = { format: 'png' as const };
const route = (extra: Record<string, unknown>): BackendInput => ({ name: 'files', endpoints: [{ id: 'pic', type: 'static', method: 'GET', path: '/pic', ...extra }] }) as BackendInput;
const problems = (definition: unknown): string => {
  try {
    parseBackend(definition);
    return '';
  } catch (error) {
    return error instanceof DefinitionError ? error.message : String(error);
  }
};
const fileProblems = (file: unknown): string => problems(route({ file }));

describe('X1-AC-1: the `file` of a response', () => {
  it('X1-AC-1: a fixed route and a scenario take a file', () => {
    expect(problems(route({ file: png }))).toBe('');
    expect(problems(route({ scenarios: { photo: { file: png } } }))).toBe('');
    expect(problems({ name: 'f', collections: [{ name: 'rows', fields: [] }], endpoints: [{ id: 'l', type: 'crud', action: 'list', collection: 'rows', method: 'GET', path: '/rows', scenarios: { photo: { status: 500, file: png } } }] })).toBe('');
  });

  it('X1-AC-1: a file and a body together are refused, with the place and a way out', () => {
    expect(problems(route({ file: png, body: { a: 1 } }))).toMatch(/endpoints\[0\]\.file: A response has a "body" or a "file", not both/);
    expect(problems(route({ scenarios: { photo: { file: png, body: null } } }))).toMatch(/scenarios\.photo\.file: A response has a "body" or a "file", not both/);
  });

  it('X1-AC-1: a status without content cannot have a file', () => {
    for (const status of [101, 204, 205, 304]) {
      expect(problems(route({ status, file: png })), String(status)).toMatch(new RegExp(`file: A ${String(status)} response has no content`));
      expect(problems(route({ scenarios: { photo: { status, file: png } } })), String(status)).toMatch(new RegExp(`file: A ${String(status)} response has no content`));
    }
    expect(problems(route({ status: 404, file: png }))).toBe('');
  });

  it('X1-AC-1: the admin API gives the same message for a route and for a draft', async () => {
    const { backend } = await serve(route({ file: png }));
    const admin = (path: string, body: unknown): Promise<Response> =>
      fetch(`http://127.0.0.1:${String(backend.admin.port)}/__admin${path}`, { method: 'POST', headers: { authorization: `Bearer ${backend.admin.token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const added = await admin('/endpoints', { id: 'b', type: 'static', method: 'GET', path: '/b', file: png, body: {} });
    expect(added.status).toBe(400);
    expect(await added.text()).toContain('not both');
    const draft = await admin('/drafts', { endpointId: 'pic', scenario: { file: png, body: {} } });
    expect(draft.status).toBe(400);
    expect(await draft.text()).toContain('not both');
  });
});

describe('X1-AC-6: what a file may be', () => {
  it('X1-AC-6: numbers outside the limits are refused, a whole placeholder is accepted', () => {
    expect(fileProblems({ ...png, width: 0 })).toContain('file.width');
    expect(fileProblems({ ...png, width: IMAGE_SIDE_MAX + 1 })).toContain('file.width');
    expect(fileProblems({ ...png, width: 6000, height: 6000 })).toMatch(/12,000,000 pixels/);
    expect(fileProblems({ ...png, bytes: FILE_BYTES_MAX + 1 })).toContain('file.bytes');
    expect(fileProblems({ ...png, width: '{{query.w}}', height: '{{ body.size.h | number }}', bytes: '{{query.bytes}}' })).toBe('');
    for (const width of ['400', 'w={{query.w}}', '{{query.w}}0', '{{a}}{{b}}', '']) expect(fileProblems({ ...png, width }), width).toContain('file.width');
  });

  it('X1-AC-6: the format, the style and the colours come from a list or a pattern, never from a request', () => {
    expect(fileProblems({ format: '{{query.f}}' })).toContain('file.format');
    expect(fileProblems({ format: 'webp' })).toContain('file.format');
    expect(fileProblems({ ...png, style: '{{query.s}}' })).toContain('file.style');
    expect(fileProblems({ ...png, colors: ['#336699', '#ffcc00'], textColor: '#ffffff' })).toBe('');
    expect(fileProblems({ ...png, colors: ['red'] })).toContain('file.colors[0]');
    expect(fileProblems({ ...png, colors: [] })).toContain('file.colors');
    expect(fileProblems({ ...png, colors: ['#111111', '#222222', '#333333'] })).toContain('file.colors');
  });

  it('X1-AC-6: a field that does not exist is refused, and so is a long text', () => {
    expect(fileProblems({ ...png, pages: 3 })).toMatch(/pages/);
    expect(fileProblems({ ...png, text: 'x'.repeat(IMAGE_TEXT_MAX + 1) })).toContain('file.text');
  });
});

describe('X1-AC-7: letters that a picture cannot draw', () => {
  it('X1-AC-7: fixed text with one is refused for PNG and JPEG and says to use svg', () => {
    expect(fileProblems({ ...png, text: 'مرحبا' })).toMatch(/file\.text: A png image cannot draw "م".*svg/);
    expect(fileProblems({ format: 'jpeg', text: 'Hi 😀' })).toMatch(/cannot draw "😀"/);
    expect(fileProblems({ format: 'svg', text: 'مرحبا 😀' })).toBe('');
  });

  it('X1-AC-7: German, French and Spanish are drawn, also when the accents are separate characters', () => {
    const text = 'ÄÖÜäöüß ÀÂÇÈÉÊËÎÏÔÙÛÜŸŒÆ àâçèéêëîïôùûüÿœæ ÁÉÍÑÓÚÜ áéíñóúü ¿¡ «»';
    expect(fileProblems({ ...png, text })).toBe('');
    expect(fileProblems({ ...png, text: text.normalize('NFD') })).toBe('');
  });

  it('X1-AC-7: a letter has one accent, so text cannot make letters without end', () => {
    expect(fileProblems({ ...png, text: 'a\u0301' })).toBe('');
    expect(fileProblems({ ...png, text: 'a\u0301\u0301' })).toMatch(/cannot draw/);
    expect(fileProblems({ ...png, text: 'c\u0327\u0301' })).toMatch(/cannot draw/);
  });

  it('X1-AC-7: a placeholder in the text is not read as letters', () => {
    expect(fileProblems({ ...png, text: 'Product {{params.id}}\n{{fake.name}}' })).toBe('');
  });
});
