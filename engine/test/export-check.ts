import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { z } from 'zod';

import { buildOpenApi } from '../src/openapi.ts';
import type { Backend } from '../src/schema.ts';
import { generateTypes } from '../src/types-gen.ts';

import { tempDir } from './helpers.ts';

type Json = Record<string, unknown>;
type Content = Record<string, { schema?: unknown }>;
interface Operation {
  parameters?: { name: string; in: string; required?: boolean; schema?: unknown }[];
  requestBody?: { required?: boolean; content: Content };
  responses: Record<string, { content?: Content }>;
}

/** One call to a backend, as the check needs it. A `body` that is a FormData goes out as a form. */
export interface ExportCall {
  /** `GET /products/:id?limit=1`: the path as the app sends it. */
  request: string;
  body?: unknown;
  token?: string;
  status: number;
}

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isJson = (type: string): boolean => /^application\/(problem\+)?json/.test(type);

/** The schema with its references filled in, and closed: a key that the export does not name is an error here. */
function closed(schema: unknown, components: Json): unknown {
  if (Array.isArray(schema)) return schema.map((item) => closed(item, components));
  if (!isObject(schema)) return schema;
  if (typeof schema.$ref === 'string') return closed(components[schema.$ref.split('/').at(-1) ?? ''], components);
  const out: Json = {};
  for (const [key, value] of Object.entries(schema)) {
    out[key] = key === 'properties' && isObject(value) ? Object.fromEntries(Object.entries(value).map(([name, inner]) => [name, closed(inner, components)])) : closed(value, components);
  }
  if (isObject(out.properties)) out.additionalProperties ??= false;
  return out;
}

/**
 * Sends calls to a backend and holds each request and reply against what the backend says about itself: the OpenAPI
 * export and the TypeScript types. `problems` lists every difference, so one run shows them all.
 */
export class ExportCheck {
  readonly problems: string[] = [];
  private readonly paths: Record<string, Record<string, Operation>>;
  private readonly components: Json;
  private readonly types: string;
  private readonly good = new Set<string>();
  private readonly literals: string[] = [];
  private readonly url: string;

  constructor(definition: Backend, url: string) {
    this.url = url;
    const document = buildOpenApi(definition) as unknown as { paths: ExportCheck['paths']; components: { schemas: Json } };
    this.paths = document.paths;
    this.components = document.components.schemas;
    this.types = generateTypes(definition);
  }

  async call({ request, body, token, status }: ExportCall): Promise<Json> {
    const [method = '', target = ''] = request.split(' ');
    const form = body instanceof FormData;
    const response = await fetch(this.url + target, {
      method,
      headers: { ...(token === undefined ? {} : { authorization: `Bearer ${token}` }), ...(body === undefined || form ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: form || typeof body === 'string' ? body : JSON.stringify(body) }),
    });
    const type = (response.headers.get('content-type') ?? '').split(';')[0] ?? '';
    const reply: unknown = isJson(type) ? await response.json() : await response.arrayBuffer().then(() => undefined);
    const where = `${request} ${String(response.status)}`;
    if (response.status !== status) this.problems.push(`${where}: expected ${String(status)}, got ${JSON.stringify(reply)}`);
    const url = new URL(target, this.url);
    const found = this.operation(method, url.pathname);
    if (found === undefined) {
      this.problems.push(`${where}: the export has no such route`);
      return isObject(reply) ? reply : {};
    }
    const { key, operation } = found;
    const documented = operation.responses[String(response.status)];
    if (documented === undefined) this.problems.push(`${where}: the export does not name this status`);
    else if ((documented.content?.[type] ?? documented.content?.['*/*']) === undefined) this.problems.push(`${where}: the export does not name ${type}`);
    else if (reply !== undefined) this.fits(`${where} reply`, documented.content?.[type]?.schema, reply);
    const kind = response.ok ? `${String(response.status)} response of ${key}` : undefined;
    if (reply !== undefined) this.typed(where, kind, reply);
    if (response.ok) {
      this.good.add(key);
      this.checkRequest(where, key, operation, url, body);
    }
    return isObject(reply) ? reply : { value: reply };
  }

  /** The routes of the export that no call reached with a 2xx. */
  missed(): string[] {
    return Object.entries(this.paths)
      .flatMap(([path, item]) => Object.keys(item).map((method) => `${method.toUpperCase()} ${path}`))
      .filter((key) => !this.good.has(key));
  }

  /** Compiles every request and reply of the run as a literal of its generated type. Returns what TypeScript says. */
  typeErrors(): string {
    const dir = tempDir();
    writeFileSync(join(dir, 'api-types.ts'), this.types);
    writeFileSync(join(dir, 'calls.ts'), `import type * as Api from './api-types';\n${this.literals.join('\n')}\n`);
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
    try {
      execFileSync(process.execPath, [tsc, '--noEmit', '--strict', '--target', 'es2022', '--module', 'esnext', '--moduleResolution', 'bundler', '--skipLibCheck', join(dir, 'calls.ts')], { stdio: 'pipe', cwd: dir });
      return '';
    } catch (error) {
      return String((error as { stdout?: Buffer }).stdout ?? error);
    }
  }

  /** The operation of a path. A path without parameters wins, as in the router. */
  private operation(method: string, path: string): { key: string; operation: Operation } | undefined {
    const candidates = Object.entries(this.paths)
      .filter(([pattern, item]) => item[method.toLowerCase()] !== undefined && new RegExp(`^${pattern.replace(/\{[^}]+\}/g, '[^/]+')}$`).test(path))
      .sort(([a], [b]) => a.split('{').length - b.split('{').length);
    const [pattern, item] = candidates[0] ?? [];
    const operation = item?.[method.toLowerCase()];
    return pattern === undefined || operation === undefined ? undefined : { key: `${method} ${pattern}`, operation };
  }

  private checkRequest(where: string, key: string, operation: Operation, url: URL, body: unknown): void {
    const query = (operation.parameters ?? []).filter((parameter) => parameter.in === 'query').map((parameter) => parameter.name);
    for (const name of url.searchParams.keys()) if (!query.includes(name)) this.problems.push(`${where}: the export does not name the query parameter ${name}`);
    if (body === undefined) {
      if (operation.requestBody?.required === true) this.problems.push(`${where}: worked without the body that the export requires`);
      return;
    }
    if (operation.requestBody === undefined) this.problems.push(`${where}: the export names no body`);
    else if (body instanceof FormData) {
      if (operation.requestBody.content['multipart/form-data'] === undefined) this.problems.push(`${where}: the export names no form`);
    } else {
      this.fits(`${where} request`, operation.requestBody.content['application/json']?.schema, body);
      this.typed(`${where} request`, `Request body of ${key}`, body);
    }
  }

  private fits(where: string, schema: unknown, value: unknown): void {
    if (schema === undefined) {
      this.problems.push(`${where}: the export has no schema`);
      return;
    }
    const result = z.fromJSONSchema(closed(schema, this.components) as Parameters<typeof z.fromJSONSchema>[0]).safeParse(value);
    if (!result.success) this.problems.push(...result.error.issues.map((issue) => `${where}: ${issue.path.join('.') || '(all)'}: ${issue.message}`));
  }

  /** Remembers a value to compile. Without `about` it is an error, which has the type `Problem`. */
  private typed(where: string, about: string | undefined, value: unknown): void {
    const lines = this.types.split('\n');
    const at = lines.findIndex((line) => about !== undefined && line.startsWith(`/** ${about}`) && /^( \*\/|:)/.test(line.slice(about.length + 4)));
    const name = about === undefined ? 'Problem' : /^export (?:interface|type) (\w+)/.exec(lines[at + 1] ?? '')?.[1];
    if (name === undefined || (about !== undefined && at < 0)) this.problems.push(`${where}: the types have no "${about ?? ''}"`);
    else this.literals.push(`/* ${where.replaceAll('*/', '')} */ export const v${String(this.literals.length)}: Api.${name} = ${JSON.stringify(value)};`);
  }
}
