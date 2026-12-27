import { BRAND } from './brand.ts';
import { openApiPath, sortKeys, type Json } from './shared/json.ts';

import { builtinRequestOf } from './builtin-request.ts';
import { LIST_PARAMETERS, MAX_CURSOR_LIMIT } from './constants.ts';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './content-public.ts';
import { invalidRequestsMode, missingHeadersMode } from './import/request-validation.ts';
import { FORMATS } from './files/formats.ts';
import { wrapperOf } from './responses.ts';
import type { Backend, Collection, ContentField, CrudEndpoint, Endpoint, Field, RequestSchemasValue } from './schema.ts';

type JsonObject = { [key: string]: Json };

const PROBLEM: JsonObject = {
  type: 'object',
  description: 'An RFC 9457 problem details object. `message` repeats `detail`.',
  properties: {
    type: { type: 'string' },
    title: { type: 'string' },
    status: { type: 'integer' },
    detail: { type: 'string' },
    message: { type: 'string' },
    errors: {
      type: 'array',
      items: { type: 'object', properties: { path: { type: 'string' }, message: { type: 'string' } }, required: ['path', 'message'] },
    },
  },
  required: ['type', 'title', 'status'],
};

const str: JsonObject = { type: 'string' };
const USER: JsonObject = {
  type: 'object',
  description: 'Contract C13 `User`. Custom profile fields are added to it.',
  properties: { id: { type: 'integer' }, username: str, email: str, firstName: str, lastName: str, gender: str, image: str },
  required: ['id', 'username', 'email', 'firstName', 'lastName', 'gender', 'image'],
};
const object = (properties: JsonObject, required: string[]): JsonObject => ({ type: 'object', properties, required });
/** Component schemas of the built-in endpoint types; written when an `auth`, `users` or `upload` endpoint exists. */
const BUILTIN_SCHEMAS: Readonly<Record<string, JsonObject>> = {
  User: USER,
  LoginResult: object({ ...(USER.properties as JsonObject), accessToken: str, refreshToken: str }, [...(USER.required as string[]), 'accessToken', 'refreshToken']),
  Tokens: object({ accessToken: str, refreshToken: str }, ['accessToken', 'refreshToken']),
  Success: object({ success: { type: 'boolean' } }, ['success']),
  OtpResendResult: object({ success: { type: 'boolean' }, retryAfterSec: { type: 'integer', minimum: 0 } }, ['success', 'retryAfterSec']),
  MediaFile: object({ id: str, url: str, name: str, mime: str, size: { type: 'integer' } }, ['id', 'url', 'name', 'mime', 'size']),
};

const STATUS_TEXT: Readonly<Record<number, string>> = {
  200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
  404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 422: 'Unprocessable Content', 429: 'Too Many Requests', 500: 'Internal Server Error',
  501: 'Not Implemented', 503: 'Service Unavailable',
};

const pascal = (text: string): string =>
  text.split(/[^A-Za-z0-9]+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');

function baseSchema(field: Field): JsonObject {
  {
    switch (field.type) {
      case 'number':
        return { type: 'number' };
      case 'boolean':
        return { type: 'boolean' };
      case 'enum':
        return { type: 'string', enum: field.enumValues ?? [] };
      case 'date':
        return { type: 'string', description: 'ISO 8601 date or date-time.' };
      case 'json':
        return { description: 'Any JSON value.' };
      case 'relation':
        return { type: 'integer', description: `The id of a record in "${field.relationTo ?? ''}".` };
      case 'media':
        return { type: 'string', description: 'A media id.' };
      default:
        return { type: 'string' };
    }
  }
}

function fieldSchema(field: Field): JsonObject {
  const base = baseSchema(field);
  if (field.default !== undefined) base.default = field.default as Json;
  return base;
}

/** The record as the API returns it (every field), and as it is sent (required fields without a default). */
function collectionSchemas(collection: Collection, hidden: ReadonlySet<string> = new Set()): { output: JsonObject; input: JsonObject } {
  const props: JsonObject = { id: { type: 'integer' } };
  const inputProps: JsonObject = {};
  const required: string[] = [];
  const present: string[] = ['id'];
  for (const field of collection.fields) {
    const schema = fieldSchema(field);
    inputProps[field.name] = schema;
    if (!hidden.has(field.name)) props[field.name] = field.required || field.type === 'json' ? schema : { oneOf: [schema, { type: 'null' }] };
    // A required field always holds a value, so every response shows it.
    if (!hidden.has(field.name) && field.required) present.push(field.name);
    if (field.required && field.default === undefined) required.push(field.name);
  }
  return {
    output: { type: 'object', properties: props, required: present },
    input: { type: 'object', properties: inputProps, additionalProperties: false, ...(required.length > 0 ? { required } : {}) },
  };
}

function problem(description: string): JsonObject {
  return { description, content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } } } };
}

/** The `requestBody` of a static endpoint: its body schema, with its example body when it has one. */
function requestBodyOf(request: RequestSchemasValue | undefined): { requestBody: Json } | undefined {
  if (request?.body === undefined && request?.example === undefined) return undefined;
  const media: JsonObject = {
    ...(request.body === undefined ? {} : { schema: request.body as Json }),
    ...(request.example === undefined ? {} : { example: request.example as Json }),
  };
  return { requestBody: { required: request.bodyRequired === true, content: { 'application/json': media } } };
}

function scenarioResponses(endpoint: Endpoint, responses: JsonObject, success: number): void {
  const byStatus = new Map<number, string[]>();
  for (const [name, scenario] of Object.entries(endpoint.scenarios)) {
    const status = scenario.status ?? success;
    if (status === success) continue;
    byStatus.set(status, [...(byStatus.get(status) ?? []), name]);
  }
  for (const [status, names] of [...byStatus].sort((a, b) => a[0] - b[0])) {
    const note = `Scenario ${names.map((name) => `\`${name}\``).join(', ')} (header \`x-mockrain-scenario\`).`;
    const existing = responses[String(status)] as JsonObject | undefined;
    const text = `${STATUS_TEXT[status] ?? 'Response'}. ${note}`;
    if (existing === undefined) responses[String(status)] = names.every((name) => endpoint.scenarios[name]?.file !== undefined) ? { description: text } : problem(text);
    else existing.description = `${String(existing.description)} ${note}`;
  }
}

const BINARY: JsonObject = { schema: { type: 'string', format: 'binary' } };

/** Adds the type of every file that an endpoint can answer with. A file is never put inside the success wrapper. */
function fileResponses(endpoint: Endpoint, responses: JsonObject): void {
  const files = Object.values(endpoint.scenarios).flatMap(({ status, file }) => (file === undefined ? [] : [{ status: status ?? 200, file }]));
  if (endpoint.type === 'static' && endpoint.file !== undefined) files.unshift({ status: endpoint.status, file: endpoint.file });
  for (const { status, file } of files) {
    const response = (responses[String(status)] ??= { description: STATUS_TEXT[status] ?? 'Response' }) as JsonObject;
    response.content = { ...(response.content as JsonObject | undefined), [FORMATS[file.format].mime]: FORMATS[file.format].text === true ? { schema: str } : BINARY };
  }
}

function fieldProblems(responses: JsonObject, status: Backend['invalidStatus'], unique: boolean): void {
  if (unique && status === undefined) responses['409'] = problem('A unique field already holds that value.');
  responses[String(status ?? 400)] = problem(unique && status !== undefined
    ? 'A field is invalid or a value is taken.'
    : 'The body failed validation. `errors` names every invalid field.');
}

/** The request body of a create or an update. Routes that take only some of the fields get a schema of their own. */
function crudBody(endpoint: CrudEndpoint, collection: Collection, input: Json): JsonObject {
  const json = (schema: Json): JsonObject => ({ 'application/json': { schema } });
  const partial = endpoint.action === 'updateAll' || (endpoint.action === 'update' && (endpoint.method !== 'PUT' || endpoint.partial === true || endpoint.single === true));
  if (!partial && endpoint.set === undefined && endpoint.ownerField === undefined) return { required: true, content: json(input) };
  const sent = collection.fields.filter((field) => field.name !== endpoint.ownerField && !Object.hasOwn(endpoint.set ?? {}, field.name));
  const required = partial ? [] : sent.filter((field) => field.required && field.default === undefined).map((field) => field.name);
  return {
    required: endpoint.set === undefined || (endpoint.action === 'create' && required.length > 0),
    content: json({
      type: 'object',
      properties: Object.fromEntries(sent.map((field) => [field.name, partial ? baseSchema(field) : fieldSchema(field)])),
      additionalProperties: false,
      ...(required.length > 0 ? { required } : {}),
    }),
  };
}

/** The row as this route shows it: without its hidden fields, and on a `single` route without its id and owner. */
function rowSchema(endpoint: CrudEndpoint, collection: Collection, name: string): Json {
  const single = endpoint.single === true;
  if (!single && endpoint.hiddenFields.length === 0) return ref(name);
  const { output } = collectionSchemas(collection, new Set([...endpoint.hiddenFields, ...(single ? [endpoint.ownerField ?? ''] : [])]));
  if (!single) return output;
  const { id: _id, ...properties } = output.properties as JsonObject;
  return object(properties, (output.required as string[]).filter((field) => field !== 'id'));
}

/** What `deleteMarkers` adds to the deleted row. */
const DELETE_MARKS: JsonObject = object({ isDeleted: { const: true }, deletedOn: str }, ['isDeleted', 'deletedOn']);

function crudOperation(endpoint: CrudEndpoint, collection: Collection, name: string, status: Backend['invalidStatus']): JsonObject {
  const record = rowSchema(endpoint, collection, name);
  const input: Json = { $ref: `#/components/schemas/${name}Input` };
  const responses: JsonObject = {};
  const parameters: Json[] = [];
  const idParam: JsonObject = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };
  const json = (schema: Json): JsonObject => ({ 'application/json': { schema } });
  let requestBody: JsonObject | undefined;
  let success = 200;
  /** The success response of a write: the row, or `{ success: true }`. */
  const written = (status: number, description: string, schema: Json = record): void => {
    success = status;
    responses[String(status)] = endpoint.reply === 'success' ? answer(status, ref('Success')) : { description, content: json(schema) };
  };
  const byId = (): void => {
    if (endpoint.single === true) return;
    parameters.push(idParam);
    responses['404'] = problem('No record with that id.');
    if (status !== undefined) responses[String(status)] = problem('The id is not a whole number, 1 or more.');
  };
  switch (endpoint.action) {
    case 'list': {
      const search: [string, JsonObject, string] = ['q', { type: 'string' }, 'Case-insensitive search over the searchable string fields.'];
      const cursor = endpoint.listShape === 'cursor';
      const paging: [string, JsonObject, string][] = cursor
        ? [
            ['limit', { type: 'integer', minimum: 1, maximum: MAX_CURSOR_LIMIT, default: endpoint.defaultLimit }, 'Rows per page.'],
            ['before', { type: 'integer', minimum: 1 }, 'The `next` of the page before. Leave it out for the newest rows.'],
            search,
          ]
        : [
            ['limit', { type: 'integer', minimum: 0, default: endpoint.defaultLimit }, '0 returns every row.'],
            ['skip', { type: 'integer', minimum: 0 }, 'Rows to skip.'],
            ['page', { type: 'integer', minimum: 1 }, 'With pageSize: the 1-based page.'],
            ['pageSize', { type: 'integer', minimum: 1 }, 'Rows per page.'],
            ['sort', { type: 'string' }, 'A field, `-field` for descending, or a comma list.'],
            ['sortBy', { type: 'string' }, 'Another way to sort: a field, with its direction in `order`.'],
            ['order', { type: 'string', enum: ['asc', 'desc'] }, 'The direction of `sortBy`.'],
            search,
          ];
      for (const [param, schema, description] of paging) {
        parameters.push({ name: param, in: 'query', required: false, schema, description });
      }
      for (const field of collection.fields) {
        if (endpoint.hiddenFields.includes(field.name) || field.type === 'json' || LIST_PARAMETERS.has(field.name) || (cursor && field.name === 'before')) continue;
        parameters.push({ name: field.name, in: 'query', required: false, schema: fieldSchema(field), description: 'Equality filter.' });
      }
      const list: JsonObject = cursor
        ? object({ [collection.name]: { type: 'array', items: record }, next: { oneOf: [{ type: 'integer' }, { type: 'null' }], description: 'The `before` of the following page, or null on the last one.' } }, [collection.name, 'next'])
        : endpoint.listShape === 'paged'
          ? { type: 'object', properties: { items: { type: 'array', items: record }, total: { type: 'integer' }, page: { type: 'integer' }, pageSize: { type: 'integer' } }, required: ['items', 'total', 'page', 'pageSize'] }
          : { type: 'object', properties: { [collection.name]: { type: 'array', items: record }, total: { type: 'integer' }, skip: { type: 'integer' }, limit: { type: 'integer' } }, required: [collection.name, 'total', 'skip', 'limit'] };
      responses['200'] = { description: STATUS_TEXT[200] ?? 'OK', content: json(list) };
      responses[String(status ?? 400)] = problem('A query parameter is invalid.');
      break;
    }
    case 'get':
      byId();
      responses['200'] = { description: 'OK', content: json(record) };
      break;
    case 'create':
      requestBody = crudBody(endpoint, collection, input);
      written(endpoint.successStatus ?? 201, STATUS_TEXT[endpoint.successStatus ?? 201] ?? 'Created');
      fieldProblems(responses, status, true);
      break;
    case 'update':
      byId();
      requestBody = crudBody(endpoint, collection, input);
      written(endpoint.successStatus ?? 200, STATUS_TEXT[endpoint.successStatus ?? 200] ?? 'OK');
      fieldProblems(responses, status, true);
      break;
    case 'updateAll':
      requestBody = crudBody(endpoint, collection, input);
      written(endpoint.successStatus ?? 200, 'How many rows were changed.', object({ updated: { type: 'integer' } }, ['updated']));
      fieldProblems(responses, status, true);
      break;
    case 'count': {
      const count = endpoint.countName ?? 'count';
      responses['200'] = { description: 'How many rows match.', content: json(object({ [count]: { type: 'integer' } }, [count])) };
      break;
    }
    case 'values': {
      const field = collection.fields.find((candidate) => candidate.name === endpoint.field);
      responses['200'] = { description: 'The different values, sorted, without the empty ones.', content: json({ type: 'array', items: field === undefined ? {} : baseSchema(field) }) };
      break;
    }
    case 'delete':
      byId();
      written(endpoint.successStatus ?? 200, endpoint.deleteMarkers ? 'The deleted record, with `isDeleted: true` and `deletedOn`.' : 'The deleted record.', endpoint.deleteMarkers ? { allOf: [record, DELETE_MARKS] } : record);
      break;
  }
  scenarioResponses(endpoint, responses, success);
  return { ...(parameters.length > 0 ? { parameters } : {}), ...(requestBody === undefined ? {} : { requestBody }), responses };
}

/** A schema that describes a JSON example: its types, with every key required. Good enough to compare shapes. */
export function inferSchema(value: unknown): JsonObject {
  if (value === null) return { type: 'null' };
  if (Array.isArray(value)) return value.length === 0 ? { type: 'array' } : { type: 'array', items: inferSchema(value[0]) };
  switch (typeof value) {
    case 'string':
      return str;
    case 'number':
      return { type: 'number' };
    case 'boolean':
      return { type: 'boolean' };
    case 'object': {
      const entries = Object.entries(value as Record<string, unknown>);
      const properties: JsonObject = {};
      for (const [key, entry] of entries) properties[key] = inferSchema(entry);
      return { type: 'object', properties, required: entries.map(([key]) => key) };
    }
    default:
      return {};
  }
}

const ref = (name: string): Json => ({ $ref: `#/components/schemas/${name}` });
const jsonContent = (schema: Json): JsonObject => ({ 'application/json': { schema } });
const answer = (status: number, schema: Json): JsonObject => ({ description: STATUS_TEXT[status] ?? 'Response', content: jsonContent(schema) });

/** The operation of an `auth`, `users`, `upload`, `download` or `handler` endpoint. */
function builtinOperation(endpoint: Exclude<Endpoint, { type: 'crud' | 'static' }>, definition: Pick<Backend, 'auth' | 'invalidStatus'>): JsonObject {
  const responses: JsonObject = {};
  const request = builtinRequestOf(endpoint, definition);
  let requestBody: JsonObject | undefined = request === undefined ? undefined : { required: request.bodyRequired, content: { 'application/json': { schema: request.body, example: request.example } } };
  let description: string | undefined;
  switch (endpoint.type) {
    case 'auth':
      if (endpoint.action === 'login' || endpoint.action === 'refresh') responses['403'] = problem('The account is disabled.');
      if (endpoint.action !== 'me') fieldProblems(responses, definition.invalidStatus, endpoint.action === 'register' || endpoint.action === 'updateMe');
      switch (endpoint.action) {
        case 'login':
          responses['200'] = answer(200, ref('LoginResult'));
          responses[String(definition.auth.loginFailureStatus ?? 400)] = problem('Invalid credentials.');
          break;
        case 'refresh':
          responses['200'] = answer(200, ref('Tokens'));
          responses['401'] = problem('Invalid refresh token.');
          break;
        case 'me':
          responses['200'] = answer(200, ref('User'));
          break;
        case 'register':
          responses['201'] = answer(201, ref('User'));
          break;
        case 'updateMe':
          responses['200'] = answer(200, { anyOf: [ref('User'), ref('LoginResult')] });
          break;
        case 'logout':
          description = endpoint.auth === 'bearer'
            ? 'Send an access token. Without a refreshToken this ends all sessions.'
            : 'Send an access token, a refreshToken or both to end a session.';
          responses['200'] = answer(200, ref('Success'));
          break;
        case 'photo':
          responses['200'] = answer(200, ref('User'));
          responses['413'] = problem('The picture is too large.');
          break;
        case 'deleteMe':
        case 'resetPassword':
        case 'forgotPassword':
          responses['200'] = answer(200, ref('Success'));
          break;
        case 'otpVerify':
          responses['200'] = answer(200, ref('Success'));
          break;
        case 'otpResend':
          responses['200'] = answer(200, ref('OtpResendResult'));
          break;
      }
      break;
    case 'users':
      if (endpoint.action !== 'get') fieldProblems(responses, definition.invalidStatus, true);
      responses[endpoint.action === 'add' ? '201' : '200'] = answer(endpoint.action === 'add' ? 201 : 200, ref('User'));
      if (endpoint.action !== 'add') {
        responses['403'] = problem('Only the signed-in user may read or change their own profile.');
        responses['404'] = problem('No user with that id.');
      }
      break;
    case 'upload':
      requestBody = {
        required: true,
        content: { 'multipart/form-data': { schema: object({ file: { type: 'string', format: 'binary' } }, ['file']) } },
      };
      responses['201'] = answer(201, endpoint.multiple ? object({ files: { type: 'array', items: ref('MediaFile') } }, ['files']) : ref('MediaFile'));
      responses['400'] = problem('The form has no file, or it could not be read.');
      responses['413'] = problem('The file is larger than the limit.');
      break;
    case 'download':
      responses['200'] = { description: 'The file, with its own content type.', content: { '*/*': { schema: { type: 'string', format: 'binary' } } } };
      responses['404'] = problem('No file with that id.');
      break;
    case 'sse':
      responses['200'] = { description: 'A `text/event-stream` that stays open: server-sent events.', content: { 'text/event-stream': { schema: { type: 'string' } } } };
      responses['429'] = problem('Too many connections to this endpoint or from this address.');
      break;
    case 'graphql':
      responses['200'] = answer(200, object({ data: { description: 'The result of the operation (null when it failed as a whole).' }, errors: { type: 'array', items: { type: 'object', properties: { message: str, locations: { type: 'array' }, path: { type: 'array' }, extensions: { type: 'object' } }, required: ['message'] } } }, []));
      responses['400'] = answer(400, object({ errors: { type: 'array', items: { type: 'object', properties: { message: str }, required: ['message'] } } }, ['errors']));
      responses['413'] = answer(413, object({ errors: { type: 'array', items: { type: 'object', properties: { message: str }, required: ['message'] } } }, ['errors']));
      description = 'A GraphQL endpoint: send `{ "query", "variables", "operationName" }` as JSON. The answer is `{ data, errors }`. Subscriptions use a WebSocket on the same path with the `graphql-transport-ws` subprotocol. Batching is not supported.';
      break;
    case 'inbox':
      responses[String(endpoint.status)] = { description: 'The configured answer.', content: { 'application/json': endpoint.body === undefined ? {} : { example: endpoint.body as Json } } };
      responses['413'] = problem('The body is larger than 1 MB.');
      description = 'An inbox: captures any method, headers and body (up to 1 MB) so they can be read in the dashboard. Documented as POST; every method works.';
      break;
    case 'websocket':
      responses['101'] = { description: 'Switching Protocols: the connection becomes a WebSocket (use ws:// or wss://). A plain GET answers 426.' };
      responses['426'] = problem('This is a WebSocket endpoint.');
      responses['429'] = problem('Too many connections to this endpoint or from this address.');
      break;
    case 'handler':
      responses['200'] = { description: 'Whatever the handler returns.', content: { 'application/json': {} } };
      responses['500'] = problem('The handler threw.');
      responses['504'] = problem('The handler ran longer than its timeout.');
      break;
  }
  return { ...(requestBody === undefined ? {} : { requestBody }), ...(description === undefined ? {} : { description, ...(endpoint.type === 'graphql' ? { 'x-graphql': true } : {}) }), responses };
}

const BODY_TOKEN = /^\{\{\s*body\s*\}\}$/;
const TOKEN = /^\{\{[^{}]*\}\}$/;

/** The schema of a wrapper (or error) template: its literal parts typed, the whole-string `{{body}}` replaced by `inner`. */
function templateSchema(template: unknown, inner: Json, tokens: Readonly<Record<string, Json>> = {}): Json {
  if (typeof template === 'string') {
    if (BODY_TOKEN.test(template)) return inner;
    if (TOKEN.test(template)) return tokens[template.slice(2, -2).trim()] ?? {};
    return str;
  }
  if (template === null) return { type: 'null' };
  if (typeof template === 'number') return { type: 'number' };
  if (typeof template === 'boolean') return { type: 'boolean' };
  if (Array.isArray(template)) return template.length === 0 ? { type: 'array' } : { type: 'array', items: templateSchema(template[0], inner, tokens) };
  if (typeof template === 'object') {
    const entries = Object.entries(template as Record<string, unknown>);
    return { type: 'object', properties: Object.fromEntries(entries.map(([key, value]) => [key, templateSchema(value, inner, tokens)])), required: entries.map(([key]) => key) };
  }
  return {};
}

/** The wrapper with `{{body}}` replaced by an example, the rest left as written. */
function templateExample(template: unknown, inner: Json): Json {
  if (typeof template === 'string') return BODY_TOKEN.test(template) ? inner : (template as Json);
  if (Array.isArray(template)) return template.map((item) => templateExample(item, inner));
  if (template !== null && typeof template === 'object') return Object.fromEntries(Object.entries(template as Record<string, unknown>).map(([key, value]) => [key, templateExample(value, inner)]));
  return template as Json;
}

/** Puts every 2xx JSON answer inside the success wrapper (the schema and its example). */
function wrapResponses(responses: JsonObject, wrapper: unknown): void {
  if (wrapper === undefined) return;
  for (const [status, response] of Object.entries(responses)) {
    const content = (response as JsonObject).content as JsonObject | undefined;
    const json = content?.['application/json'] as JsonObject | undefined;
    if (!/^2\d\d$/.test(status) || json === undefined) continue;
    const next: JsonObject = { schema: templateSchema(wrapper, (json.schema as Json | undefined) ?? {}) };
    if (json.example !== undefined) next.example = templateExample(wrapper, json.example as Json);
    (response as JsonObject).content = { ...content, 'application/json': next };
  }
}

/** The error answers under the backend's format: the Problem schema is replaced, and non-problem formats are plain JSON. */
function applyErrorFormat(definition: Backend, paths: JsonObject, schemas: JsonObject): void {
  const error = definition.responses?.error;
  if (error === undefined || error.format === 'problem') return;
  if (error.format === 'dummyjson') schemas.Problem = object({ message: str }, ['message']);
  else if (error.template !== undefined) schemas.Problem = { ...(templateSchema(error.template, {}, { status: { type: 'integer' }, message: str, errors: { type: 'array', items: {} } }) as JsonObject), description: 'The backend\'s custom error format.' };
  else return;
  for (const item of Object.values(paths)) {
    for (const op of Object.values(item as JsonObject)) {
      for (const response of Object.values(((op as JsonObject).responses ?? {}) as JsonObject)) {
        const content = (response as JsonObject).content as JsonObject | undefined;
        const problemContent = content?.['application/problem+json'];
        if (content !== undefined && problemContent !== undefined) {
          delete content['application/problem+json'];
          content['application/json'] = problemContent;
        }
      }
    }
  }
}

function operation(endpoint: Endpoint, collections: Map<string, Collection>, definition: Backend): JsonObject {
  let body: JsonObject;
  if (endpoint.type === 'crud') {
    const collection = collections.get(endpoint.collection);
    body = collection === undefined ? { responses: {} } : crudOperation(endpoint, collection, pascal(collection.name), definition.invalidStatus);
  } else if (endpoint.type === 'static') {
    const documented = (status: number): Json | undefined => Object.values(endpoint.scenarios).find((scenario) => (scenario.status ?? 200) === status && scenario.schema !== undefined)?.schema as Json | undefined;
    const schema = documented(endpoint.status) ?? (endpoint.body === undefined ? undefined : inferSchema(endpoint.body));
    const responses: JsonObject = {
      [String(endpoint.status)]: {
        description: STATUS_TEXT[endpoint.status] ?? 'Response',
        ...(schema === undefined ? {} : { content: { 'application/json': { schema, ...(endpoint.body === undefined ? {} : { example: endpoint.body as Json }) } } }),
      },
    };
    // A documented response (from an imported file) keeps its own schema and example.
    for (const scenario of Object.values(endpoint.scenarios)) {
      const status = String(scenario.status ?? endpoint.status);
      if (scenario.schema === undefined || responses[status] !== undefined) continue;
      responses[status] = {
        description: scenario.description ?? STATUS_TEXT[Number(status)] ?? 'Response',
        content: { 'application/json': { schema: scenario.schema as Json, ...(scenario.body === undefined ? {} : { example: scenario.body as Json }) } },
      };
    }
    scenarioResponses(endpoint, responses, endpoint.status);
    const parameters: Json[] = [];
    for (const [place, group] of [['path', endpoint.request?.params], ['query', endpoint.request?.query]] as const) {
      const properties = (group?.properties ?? {}) as JsonObject;
      const required = new Set((group?.required ?? []) as string[]);
      for (const [name, propSchema] of Object.entries(properties)) parameters.push({ name, in: place, required: place === 'path' || required.has(name), schema: propSchema });
    }
    for (const header of endpoint.request?.headers ?? []) {
      parameters.push({ name: header.name, in: 'header', required: header.required, schema: { type: 'string' }, ...(header.example === undefined ? {} : { example: header.example }) });
    }
    body = {
      ...(parameters.length === 0 ? {} : { parameters }),
      ...(requestBodyOf(endpoint.request) ?? {}),
      responses,
    };
  } else {
    body = builtinOperation(endpoint, definition);
  }
  const params: Json[] = [...((body.parameters ?? []) as Json[])];
  for (const [, name] of endpoint.path.matchAll(/:([A-Za-z0-9_]+)/g)) {
    if (name !== undefined && !params.some((p) => (p as JsonObject).name === name && (p as JsonObject).in === 'path')) {
      params.push({ name, in: 'path', required: true, schema: { type: 'string' } });
    }
  }
  const responses = body.responses as JsonObject;
  const invalid = String(definition.invalidStatus ?? 400);
  if (endpoint.type === 'static' && endpoint.request !== undefined) {
    const request = endpoint.request;
    if (invalidRequestsMode(request, definition.invalidRequests) === 'reject' ||
        (request.headers?.some(header => header.required) && missingHeadersMode(request, definition.missingHeaders) === 'reject')) {
      responses[invalid] ??= problem('The request failed validation.');
    }
  }
  // With `invalidStatus` 422 a body that cannot be read still responds 400: no field is wrong.
  if ((endpoint.type === 'crud' || endpoint.type === 'auth' || endpoint.type === 'users') && body.requestBody !== undefined) responses['400'] ??= problem('The body is not valid JSON.');
  if (endpoint.auth === 'bearer') responses['401'] = problem('The access token is missing or wrong.');
  const limit = endpoint.faults?.rateLimit === undefined ? definition.faults?.rateLimit : endpoint.faults.rateLimit;
  if (limit !== undefined && limit !== null) responses['429'] ??= problem('Too many requests. `Retry-After` says how many seconds to wait.');
  // A GraphQL answer is `{ data, errors }` and is never put inside the success wrapper.
  if (endpoint.type !== 'graphql') wrapResponses(responses, wrapperOf(definition, endpoint));
  fileResponses(endpoint, responses);
  return {
    operationId: endpoint.id.replaceAll(':', '_'),
    ...(endpoint.summary === undefined ? {} : { summary: endpoint.summary }),
    ...(endpoint.tags === undefined || endpoint.tags.length === 0 ? {} : { tags: [...endpoint.tags] }),
    description: `Scenarios: ${['notFound', 'unauthorized', 'forbidden', 'rateLimited', 'serverError', 'unavailable', 'slow', ...Object.keys(endpoint.scenarios)].map((n) => `\`${n}\``).join(', ')}.`,
    ...body,
    ...(params.length > 0 ? { parameters: params } : {}),
    ...(endpoint.type === 'auth' && endpoint.action === 'logout' && endpoint.auth === 'none' ? { security: [{}, { bearerAuth: [] }] } : {}),
    ...(endpoint.auth === 'bearer' ? { security: [{ bearerAuth: [] }] } : {}),
  };
}

function contentFieldSchema(field: ContentField): JsonObject {
  switch (field.type) {
    case 'number':
      return { type: 'number' };
    case 'boolean':
      return { type: 'boolean' };
    case 'enum':
      return { type: 'string', enum: field.enumValues ?? [] };
    case 'date':
      return { type: 'string', description: 'ISO 8601 date or date-time.' };
    case 'media':
      return ref('MediaFile') as JsonObject;
    case 'json':
      return { description: 'Any JSON value.' };
    case 'list':
      return { type: 'array', items: str };
    case 'richText':
      return { type: 'string', description: 'Markdown text. It is never HTML: render it with HTML disabled.' };
    default:
      return { type: 'string' };
  }
}

/** The public content API: per type, `GET <mount>/<type>` and `GET <mount>/<type>/{idOrSlug}`. */
function contentPaths(definition: Backend, schemas: JsonObject, paths: JsonObject, tags: Set<string>): void {
  const { mount, locales, defaultLocale } = definition.content;
  schemas.MediaFile ??= BUILTIN_SCHEMAS.MediaFile as JsonObject;
  const locale: JsonObject = { name: 'locale', in: 'query', required: false, schema: { type: 'string', enum: locales, default: defaultLocale }, description: 'A field this locale leaves empty shows the default locale\'s value (see `fallbackFields`).' };
  const sort: JsonObject = { name: 'sort', in: 'query', required: false, schema: { type: 'string', enum: ['-publishedAt', 'publishedAt', '-updatedAt', 'updatedAt'], default: '-publishedAt' } };
  const listParams: Json[] = [
    locale,
    { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PAGE_SIZE } },
    { name: 'skip', in: 'query', required: false, schema: { type: 'integer', minimum: 0 } },
    { name: 'cursor', in: 'query', required: false, schema: { type: 'string' }, description: 'The `nextCursor` of the previous page.' },
    sort,
  ];
  const nullable = (schema: JsonObject): JsonObject => ({ oneOf: [schema, { type: 'null' }] });
  tags.add('content');
  paths[mount] = {
    get: {
      operationId: 'content_types',
      summary: 'The content types, the locales and the default locale',
      tags: ['content'],
      responses: { '200': answer(200, object({ locales: { type: 'array', items: str }, defaultLocale: str, types: { type: 'array', items: { type: 'object' } } }, ['locales', 'defaultLocale', 'types'])) },
    },
  };
  for (const type of definition.contentTypes) {
    const name = `Content${pascal(type.name)}`;
    const fields: JsonObject = {};
    for (const field of type.fields) fields[field.name] = nullable(contentFieldSchema(field));
    schemas[name] = object(
      {
        id: { type: 'integer' },
        type: str,
        slug: nullable(str),
        locale: str,
        dir: { type: 'string', enum: ['ltr', 'rtl'], description: 'The direction of the text in this locale.' },
        availableLocales: { type: 'array', items: str },
        fallbackFields: { type: 'array', items: str },
        publishedAt: nullable(str),
        updatedAt: str,
        fields: object(fields, type.fields.map((field) => field.name)),
      },
      ['id', 'type', 'slug', 'locale', 'dir', 'availableLocales', 'fallbackFields', 'publishedAt', 'updatedAt', 'fields'],
    );
    const label = type.label ?? type.name;
    const notFound = problem('No published entry.');
    const listAnswer: JsonObject =
      type.singleton === true
        ? { '200': answer(200, ref(name)), '404': notFound }
        : {
            '200': answer(200, object({ items: { type: 'array', items: ref(name) }, total: { type: 'integer' }, limit: { type: 'integer' }, skip: { type: 'integer' }, nextCursor: nullable(str) }, ['items', 'total', 'limit', 'skip', 'nextCursor'])),
          };
    listAnswer[String(definition.invalidStatus ?? 400)] = problem('A query parameter is invalid.');
    paths[`${mount}/${type.name}`] = {
      get: {
        operationId: `content_${type.name}`,
        summary: type.singleton === true ? `The published ${label}` : `Published ${label} entries`,
        description: 'Public and read-only: only published entries. No sign-in needed.',
        tags: ['content'],
        parameters: type.singleton === true ? [locale] : listParams,
        responses: listAnswer,
      },
    };
    paths[`${mount}/${type.name}/{idOrSlug}`] = {
      get: {
        operationId: `content_${type.name}_get`,
        summary: `One published ${label} entry, by id or slug`,
        tags: ['content'],
        parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }, locale],
        responses: { '200': answer(200, ref(name)), '404': notFound, [String(definition.invalidStatus ?? 400)]: problem('The locale is invalid.') },
      },
    };
  }
}

/** The OpenAPI 3.1 document of a definition: every endpoint, with schemas built from its collections. */
export function buildOpenApi(definition: Backend, options: { prefix?: string } = {}): JsonObject {
  const collections = new Map(definition.collections.map((collection) => [collection.name, collection]));
  const schemas: JsonObject = { Problem: PROBLEM };
  const builtins = new Set<string>();
  for (const endpoint of definition.endpoints) {
    if (endpoint.type === 'auth' || endpoint.type === 'users') ['User', 'LoginResult', 'Tokens', 'Success', 'OtpResendResult'].forEach((name) => builtins.add(name));
    if (endpoint.type === 'crud' && endpoint.reply === 'success') builtins.add('Success');
    if (endpoint.type === 'upload') builtins.add('MediaFile');
  }
  for (const name of [...builtins].sort()) schemas[name] = BUILTIN_SCHEMAS[name] as JsonObject;
  for (const collection of definition.collections) {
    const name = pascal(collection.name);
    const { output, input } = collectionSchemas(collection);
    schemas[name] = output;
    schemas[`${name}Input`] = input;
  }
  const paths: JsonObject = {};
  const tags = new Set<string>();
  for (const endpoint of definition.endpoints) {
    for (const path of [endpoint.path, ...(endpoint.aliases ?? [])]) {
      const key = openApiPath(path);
      const item = (paths[key] ?? {}) as JsonObject;
      const op = operation(endpoint, collections, definition);
      // An alias is the same operation; its id gets a suffix so ids stay unique.
      item[(endpoint.method === 'ANY' ? 'post' : endpoint.method).toLowerCase()] = path === endpoint.path ? op : { ...op, operationId: `${String(op.operationId)}_alias` };
      paths[key] = item;
    }
    for (const tag of endpoint.tags ?? []) tags.add(tag);
  }
  if (definition.contentTypes.length > 0) contentPaths(definition, schemas, paths, tags);
  applyErrorFormat(definition, paths, schemas);
  const document: JsonObject = {
    openapi: '3.1.0',
    info: {
      title: definition.name,
      version: '1.0.0',
      description: `Generated from backend.json by ${BRAND.product.name}. A local development server: do not use its data or credentials anywhere else.`,
    },
    servers: [{ url: `${options.prefix ?? ''}${definition.basePath ?? ''}` || '/' }],
    tags: [...tags].sort().map((name) => ({ name })),
    paths,
    components: {
      schemas,
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer' },
        ...(definition.publicAccess === 'key' ? { accessKey: { type: 'apiKey', in: 'header', name: 'x-mockrain-access-key' } } : {}),
      },
    },
    ...(definition.publicAccess === 'key' ? { security: [{ accessKey: [] }] } : {}),
  };
  return sortKeys(document) as JsonObject;
}
