import type { Definition, ResponsesDef, ResponseTemplateDef } from '../api/types';
import type { KeyValueRow } from '../components/KeyValueTable';
import { readText, writeText } from '../lib/jsonForm';
import { DEFAULT_ERROR_TEMPLATE, DEFAULT_WRAPPER, hasBodySlot, TEMPLATE_NAME } from '../lib/placeholders';

export type ErrorFormat = 'problem' | 'dummyjson' | 'custom';
export const ERROR_FORMATS: readonly ErrorFormat[] = ['problem', 'dummyjson', 'custom'];

/** One response template as the draft keeps it. `key` stays the same while the page is open; the name is fixed once added. */
export interface TemplateForm {
  key: string;
  name: string;
  status: string;
  headers: KeyValueRow[];
  body: string;
  /** The saved body text, for "Show changes"; empty for a template added in this draft. */
  saved: string;
}

/**
 * The response defaults (Responses section): the success wrapper, the error format, the common headers and the response
 * templates. They are the `responses` and `responseTemplates` keys of `backend.json`, which the save bar writes through
 * `PUT /settings/responses`, with the two statuses that a backend can choose.
 */
export interface ResponsesForm {
  /** The status for a request that breaks the rules. Empty is the usual: 400, and 409 for a value that is taken. */
  invalidStatus: '' | '400' | '422';
  /** The status for a wrong username or password. Empty is the usual 400. */
  loginStatus: '' | '400' | '401';
  wrapOn: boolean;
  wrapper: string;
  format: ErrorFormat;
  errorTemplate: string;
  headers: KeyValueRow[];
  templates: TemplateForm[];
}

export type ResponsesProblems = Partial<Record<'wrapper' | 'errorTemplate' | 'responseHeaders' | 'templates', string>>;

let counter = 0;
/** A new row id, unique while the page is open. */
export const rowId = (prefix: string): string => {
  counter += 1;
  return `${prefix}:${String(counter)}`;
};
export const emptyHeaderRow = (): KeyValueRow => ({ id: rowId('rh'), enabled: true, key: '', value: '', description: '' });

const rowsOf = (headers: Record<string, string> | undefined, prefix: string): KeyValueRow[] =>
  Object.entries(headers ?? {}).map(([key, value], index) => ({ id: `${prefix}:${String(index)}`, enabled: true, key, value, description: '' }));

export function responsesFormFrom(definition: Definition): ResponsesForm {
  const responses = definition.responses;
  const login = definition.auth?.loginFailureStatus;
  return {
    invalidStatus: definition.invalidStatus === undefined ? '' : definition.invalidStatus === 422 ? '422' : '400',
    loginStatus: login === undefined ? '' : login === 401 ? '401' : '400',
    wrapOn: responses?.success !== undefined,
    wrapper: responses?.success === undefined ? DEFAULT_WRAPPER : writeText(responses.success),
    format: responses?.error?.format ?? 'problem',
    errorTemplate: responses?.error?.template === undefined ? DEFAULT_ERROR_TEMPLATE : writeText(responses.error.template),
    headers: rowsOf(responses?.headers, 'common'),
    templates: Object.entries(definition.responseTemplates ?? {}).map(([name, template]) => {
      const body = writeText(template.body);
      return { key: `saved:${name}`, name, status: template.status === undefined ? '' : String(template.status), headers: rowsOf(template.headers, `t:${name}`), body, saved: body };
    }),
  };
}

/** A new template with a starting body, or why the name can't be used. */
export function newTemplate(name: string, form: ResponsesForm): { ok: true; template: TemplateForm } | { ok: false; problem: string } {
  const trimmed = name.trim();
  if (!TEMPLATE_NAME.test(trimmed)) return { ok: false, problem: 'A template name starts with a letter and holds letters, digits, "-" and "_".' };
  if (form.templates.some((item) => item.name === trimmed)) return { ok: false, problem: `There is already a template named "${trimmed}".` };
  return { ok: true, template: { key: rowId('template'), name: trimmed, status: '', headers: [], body: '{\n  "message": "{{with.message}}"\n}', saved: '' } };
}

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** The first header the engine would refuse, in words, or null. */
function headerProblem(rows: readonly KeyValueRow[]): string | null {
  const seen = new Set<string>();
  for (const row of rows) {
    const name = row.key.trim();
    if (name === '') {
      if (row.value !== '') return 'every header with a value needs a name';
      continue;
    }
    if (!HEADER_NAME.test(name)) return `"${name}" is not a header name`;
    if (seen.has(name.toLowerCase())) return `the header "${name}" is listed twice`;
    seen.add(name.toLowerCase());
  }
  return null;
}

const headerRecord = (rows: readonly KeyValueRow[]): Record<string, string> | undefined => {
  const named = rows.filter((row) => row.key.trim() !== '');
  return named.length === 0 ? undefined : Object.fromEntries(named.map((row) => [row.key.trim(), row.value]));
};

const statusOf = (text: string): number | null | undefined => {
  if (text.trim() === '') return undefined;
  const status = Number(text.trim());
  return /^\d{3}$/.test(text.trim()) && status >= 100 && status <= 599 ? status : null;
};

export function responsesProblems(form: ResponsesForm): ResponsesProblems {
  const problems: ResponsesProblems = {};
  if (form.wrapOn) {
    const read = readText(form.wrapper);
    if (!read.ok) problems.wrapper = `The success wrapper is not valid JSON: ${read.message}`;
    else if (!hasBodySlot(read.value)) problems.wrapper = 'The success wrapper needs "{{body}}" (the whole string) where the endpoint\'s body goes.';
  }
  if (form.format === 'custom') {
    const read = readText(form.errorTemplate);
    if (!read.ok || read.value === undefined) problems.errorTemplate = `The error template is not valid JSON${read.ok ? '' : `: ${read.message}`}.`;
  }
  const common = headerProblem(form.headers);
  if (common !== null) problems.responseHeaders = `Common headers: ${common}.`;
  for (const item of form.templates) {
    const body = readText(item.body);
    const headers = headerProblem(item.headers);
    const problem = !body.ok ? `The body of "${item.name}" is not valid JSON: ${body.message}` : statusOf(item.status) === null ? `The status of "${item.name}" is a number from 100 to 599.` : headers === null ? null : `Headers of "${item.name}": ${headers}.`;
    if (problem !== null) {
      problems.templates = problem;
      break;
    }
  }
  return problems;
}

export interface ResponsesValue {
  responses?: ResponsesDef;
  responseTemplates?: Record<string, ResponseTemplateDef>;
  /** `null` goes back to the usual status. The engine keeps a status that is left out. */
  invalidStatus?: 400 | 422 | null;
  loginFailureStatus?: 400 | 401 | null;
}

/**
 * What `PUT /settings/responses` takes. Call only when `responsesProblems` found nothing. A key left out is removed, but
 * for the two statuses: they are there only when they changed from `base`.
 */
export function responsesValue(form: ResponsesForm, base: ResponsesForm = form): ResponsesValue {
  const responses: ResponsesDef = {};
  if (form.wrapOn) {
    const read = readText(form.wrapper);
    if (read.ok) responses.success = read.value;
  }
  if (form.format !== 'problem') {
    responses.error = { format: form.format };
    const read = readText(form.errorTemplate);
    if (form.format === 'custom' && read.ok) responses.error.template = read.value;
  }
  const common = headerRecord(form.headers);
  if (common !== undefined) responses.headers = common;
  const templates: Record<string, ResponseTemplateDef> = {};
  for (const item of form.templates) {
    const body = readText(item.body);
    const status = statusOf(item.status);
    const headers = headerRecord(item.headers);
    templates[item.name] = { ...(typeof status === 'number' ? { status } : {}), ...(headers === undefined ? {} : { headers }), ...(body.ok && body.value !== undefined ? { body: body.value } : {}) };
  }
  return {
    ...(Object.keys(responses).length === 0 ? {} : { responses }),
    ...(Object.keys(templates).length === 0 ? {} : { responseTemplates: templates }),
    ...(form.invalidStatus === base.invalidStatus ? {} : { invalidStatus: form.invalidStatus === '' ? null : form.invalidStatus === '422' ? 422 : 400 }),
    ...(form.loginStatus === base.loginStatus ? {} : { loginFailureStatus: form.loginStatus === '' ? null : form.loginStatus === '401' ? 401 : 400 }),
  };
}

/** The definition with these response defaults in place of the ones it had. */
export function withResponses(definition: Definition, { responses, responseTemplates, invalidStatus, loginFailureStatus }: ResponsesValue): Definition {
  const next: Definition = { ...definition, ...(definition.auth === undefined ? {} : { auth: { ...definition.auth } }) };
  delete next.responses;
  delete next.responseTemplates;
  if (invalidStatus === null) delete next.invalidStatus;
  else if (invalidStatus !== undefined) next.invalidStatus = invalidStatus;
  if (loginFailureStatus === null) delete next.auth?.loginFailureStatus;
  else if (loginFailureStatus !== undefined) next.auth = { ...next.auth, loginFailureStatus };
  return { ...next, ...(responses === undefined ? {} : { responses }), ...(responseTemplates === undefined ? {} : { responseTemplates }) };
}

/** A JSON text in one canonical spelling, so reformatting is not a change; text that is not JSON stays as typed. */
const canonical = (text: string): string => {
  const read = readText(text);
  return !read.ok ? text : read.value === undefined ? '' : JSON.stringify(read.value);
};
const templatesKey = (form: ResponsesForm): string =>
  JSON.stringify(form.templates.map((item) => [item.name, item.status.trim(), headerRecord(item.headers) ?? {}, canonical(item.body)]));

/** What changed, in the words the save bar names. */
export function responsesChanges(base: ResponsesForm, form: ResponsesForm): string[] {
  const changed: string[] = [];
  if (form.invalidStatus !== base.invalidStatus) changed.push('status for a wrong request');
  if (form.loginStatus !== base.loginStatus) changed.push('status for a wrong password');
  if (form.wrapOn !== base.wrapOn || (form.wrapOn && canonical(form.wrapper) !== canonical(base.wrapper))) changed.push('success wrapper');
  if (form.format !== base.format || (form.format === 'custom' && canonical(form.errorTemplate) !== canonical(base.errorTemplate))) changed.push('error format');
  if (JSON.stringify(headerRecord(form.headers) ?? {}) !== JSON.stringify(headerRecord(base.headers) ?? {})) changed.push('common headers');
  if (templatesKey(form) !== templatesKey(base)) changed.push('response templates');
  return changed;
}
