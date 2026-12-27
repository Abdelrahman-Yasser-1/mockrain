import { describe, expect, it } from 'vitest';

import type { EndpointDef, ResponseFile } from '../api/types';
import { NEW_FILE, fileOf, fileProblems, fileDraftOf, withFormat, type FileDraft } from './responseFile';
import { canonical, draftOf, itemProblem, fixedProblem, scenarioOf, withResponses } from './responses';

const SCHEMA = `file://${process.cwd()}/../engine/src/files/file-schema.ts`;
const draft = (patch: Partial<FileDraft>): FileDraft => ({ ...NEW_FILE, ...patch });

describe('X2-AC-1: a file of a response as the screen edits it', () => {
  it('X2-AC-1: an image needs nothing but its format', () => {
    expect(fileOf(NEW_FILE)).toEqual({ format: 'png' });
    expect(fileProblems(NEW_FILE)).toEqual({});
  });

  it.each<ResponseFile>([
    { format: 'png', width: 300, height: '{{query.h}}', style: 'initials', colors: ['#112233', '#445566'], textColor: '#ffffff', text: 'Mona Ali', bytes: 9000, random: 'each-request', name: 'mona', download: true },
    { format: 'pdf', pages: '{{query.n}}', paper: 'letter', sideways: true, title: 'Order', text: 'One\nTwo' },
    { format: 'svg', text: '' },
    { format: 'csv', rows: 9, text: 'id,name\n1,Mona' },
    { format: 'docx', paper: 'a4', sideways: false, random: 'same', download: false },
  ])('X2-AC-1: %j comes back as it was', (file) => {
    expect(fileOf(fileDraftOf(file))).toEqual(file);
  });

  it('X2-AC-1: another format leaves out what it does not have, and brings it back', () => {
    const image = draft({ width: '300', style: 'plain', text: 'Hello', name: 'one' });
    const paper = withFormat(image, 'pdf');
    expect(fileOf(paper)).toEqual({ format: 'pdf', text: 'Hello', name: 'one' });
    expect(fileOf(withFormat(paper, 'jpeg'))).toEqual({ format: 'jpeg', width: 300, style: 'plain', text: 'Hello', name: 'one' });
  });

  it('X2-AC-1: no words is another wish than words left out', () => {
    expect(fileOf(draft({ empty: true }))).toEqual({ format: 'png', text: '' });
    expect(fileOf(draft({ text: 'A' }))).toEqual({ format: 'png', text: 'A' });
  });
});

describe('X2-AC-1: a file in the responses of a route', () => {
  const route = { id: 'r', type: 'static', method: 'GET', path: '/r', status: 200, body: { ok: true }, scenarios: { late: { delayMs: 5, body: 1 } } } as EndpointDef;
  const start = draftOf(route);
  const [late] = start.items;
  if (late === undefined || start.fixed === null) throw new Error('fixture');
  const { fixed } = start;

  it('X2-AC-1: takes the place of the body, and gives it back', () => {
    const made = withResponses(route, { items: [{ ...late, body: 'file' }], fixed: { ...fixed, sends: 'file' } });
    expect(made).toEqual({ id: 'r', type: 'static', method: 'GET', path: '/r', status: 200, file: { format: 'png' }, scenarios: { late: { delayMs: 5, file: { format: 'png' } } } });
    const now = draftOf(made);
    expect(now.fixed).toMatchObject({ sends: 'file' });
    const [item] = now.items;
    if (item === undefined || now.fixed === null) throw new Error('fixture');
    expect(withResponses(made, { items: [{ ...item, body: 'written', bodyText: '1' }], fixed: { ...now.fixed, sends: 'written', bodyText: '{ "ok": true }' } })).toEqual(route);
  });

  it('X2-AC-1: one field changes, and the rest of the file stays as a person wrote it', () => {
    const own = { ...route, body: undefined, file: { text: '{{params.id}}', width: '{{query.w}}', format: 'png' } } as EndpointDef;
    const at = draftOf(own);
    if (at.fixed === null) throw new Error('fixture');
    const made = withResponses(own, { ...at, fixed: { ...at.fixed, file: { ...at.fixed.file, width: '90' } } }) as unknown as { file: object };
    expect(JSON.stringify(made.file)).toBe('{"text":"{{params.id}}","width":90,"format":"png"}');
    const paper = withResponses(own, { ...at, fixed: { ...at.fixed, file: withFormat(at.fixed.file, 'pdf') } }) as unknown as { file: object };
    expect(paper.file).toEqual({ text: '{{params.id}}', format: 'pdf' });
  });

  it('X2-AC-1: a file that is not sent does not make a draft', () => {
    expect(canonical({ ...start, items: [{ ...late, file: draft({ format: 'pdf' }) }] })).toBe(canonical(start));
    expect(canonical({ ...start, items: [{ ...late, body: 'file' }] })).not.toBe(canonical(start));
    expect(canonical({ ...start, fixed: { ...fixed, sends: 'file' } })).not.toBe(canonical(start));
  });

  it('X2-AC-2: a status without content cannot send one', () => {
    expect(itemProblem({ ...late, body: 'file', status: '204' }, ['late'])).toMatch(/204 response has no content/);
    expect(fixedProblem({ ...fixed, sends: 'file', status: '304' })).toMatch(/304 response has no content/);
    expect(itemProblem({ ...late, body: 'file', status: '503' }, ['late'])).toBeNull();
    expect(itemProblem({ ...late, body: 'file', file: draft({ width: '0' }) }, ['late'])).toMatch(/file/);
    expect(scenarioOf({ ...late, body: 'file', status: '' })).toEqual({ delayMs: 5, file: { format: 'png' } });
  });
});

describe('X2-AC-2: a wrong value says why, with its field', () => {
  const cases: [Partial<FileDraft>, keyof FileDraft, RegExp][] = [
    [{ width: '0' }, 'width', /whole number from 1 to 8,000/],
    [{ height: '12.5' }, 'height', /whole number from 1 to 8,000/],
    [{ width: '{{query.w' }, 'width', /dynamic value/],
    [{ width: '8000', height: '8000' }, 'width', /12,000,000 pixels/],
    [{ color: 'red' }, 'color', /#336699/],
    [{ color2: '#336699' }, 'color2', /first colour/],
    [{ color: '#336699', color2: '12' }, 'color2', /#336699/],
    [{ textColor: '#fff' }, 'textColor', /#336699/],
    [{ text: 'a'.repeat(501) }, 'text', /500 characters/],
    [{ format: 'pdf', pages: '501' }, 'pages', /from 1 to 500/],
    [{ format: 'pdf', title: 'a'.repeat(201) }, 'title', /200 characters/],
    [{ format: 'txt', text: 'a'.repeat(20_001) }, 'text', /20,000 characters/],
    [{ format: 'csv', rows: '100001' }, 'rows', /100,000/],
    [{ format: 'csv', rows: '5', bytes: '500' }, 'bytes', /not both/],
    [{ bytes: '500000001' }, 'bytes', /500,000,000/],
    [{ name: 'a'.repeat(201) }, 'name', /200 characters/],
  ];
  it.each(cases)('X2-AC-2: %j', async (patch, field, message) => {
    const wrong = draft(patch);
    expect(fileProblems(wrong)[field]).toMatch(message);
    // The backend refuses the same values, so nothing is refused here that it would take.
    const { FileSchema } = (await import(/* @vite-ignore */ SCHEMA)) as { FileSchema: { safeParse: (value: unknown) => { success: boolean } } };
    if (field !== 'color2') expect(FileSchema.safeParse(fileOf(wrong)).success).toBe(false);
  });

  it.each<Partial<FileDraft>>([
    { width: '8000', height: '1500' }, { width: '{{query.w}}', height: ' 40 ' }, { format: 'pdf', pages: '500', title: 'a'.repeat(200), text: 'a'.repeat(20_000) }, { format: 'csv', rows: '100000' },
    { bytes: '500000000', name: 'a'.repeat(200) }, { color: '#abcdef', color2: '#ABCDEF' }, { format: 'pdf', width: 'wrong, but not of a document' },
  ])('X2-AC-2: takes the largest values that the backend takes', async (patch) => {
    expect(fileProblems(draft(patch))).toEqual({});
    const { FileSchema } = (await import(/* @vite-ignore */ SCHEMA)) as { FileSchema: { safeParse: (value: unknown) => { success: boolean } } };
    expect(FileSchema.safeParse(fileOf(draft(patch))).success).toBe(true);
  });
});
