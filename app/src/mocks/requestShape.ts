import type { JsonSchema } from '../api/types';

/** The types a person picks from. `other` is everything a row cannot say (a list of values, a format): it stays as written. */
export type FieldType = 'any' | 'string' | 'integer' | 'number' | 'boolean' | 'array' | 'object' | 'other';
/** One field of the query, the path or the body. `schema` is what the file has for it. */
export interface FieldEdit {
  key: string;
  name: string;
  type: FieldType;
  required: boolean;
  example: string;
  schema: JsonSchema;
}
/** The rules of one part of a request (T17.W3c). `root` is its JSON Schema as it was read, null when it has none. */
export interface Shape {
  root: JsonSchema | null;
  rows: FieldEdit[];
}

const TYPES = ['string', 'integer', 'number', 'boolean', 'array', 'object'] as const;
/** What a simple type says with nothing more, so another kind of rule shows as `other`. */
const PLAIN = new Set(['type', 'description', 'title', 'example', 'examples', 'default', 'minimum', 'maximum', 'minLength', 'maxLength', 'properties', 'required', 'items', 'additionalProperties']);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const alike = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function typeOf(schema: JsonSchema): FieldType {
  if (!Object.keys(schema).every((name) => PLAIN.has(name))) return 'other';
  return schema.type === undefined ? 'any' : (TYPES.find((type) => type === schema.type) ?? 'other');
}
const exampleOf = (schema: JsonSchema): string => {
  const first: unknown = Array.isArray(schema.examples) ? schema.examples[0] : undefined;
  const value = schema.example ?? first ?? schema.default;
  return value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value);
};
const requiredOf = (root: JsonSchema | null): string[] => (Array.isArray(root?.required) ? root.required.map(String) : []);
const rowsOf = (root: JsonSchema | null): FieldEdit[] =>
  Object.entries(isRecord(root?.properties) ? root.properties : {}).map(([name, value], index) => {
    const schema = isRecord(value) ? value : {};
    return { key: `f${String(index)}`, name, type: typeOf(schema), required: requiredOf(root).includes(name), example: exampleOf(schema), schema };
  });

export const shapeOf = (schema: JsonSchema | undefined): Shape => ({ root: schema ?? null, rows: rowsOf(schema ?? null) });

/** Whether the rules are a list of fields. A list, a reference or a choice of schemas is changed as JSON Schema only. */
export const hasFields = ({ root }: Shape): boolean => root === null || isRecord(root.properties) || Object.keys(root).every((name) => name === 'type' && root.type === 'object');

export function addField(shape: Shape): Shape {
  let index = shape.rows.length;
  while (shape.rows.some((row) => row.key === `f${String(index)}`)) index += 1;
  return { ...shape, rows: [...shape.rows, { key: `f${String(index)}`, name: '', type: 'string', required: false, example: '', schema: { type: 'string' } }] };
}

/** An example as its type has it: `2` is a number for a number, and a text for a text. */
function exampleValue(type: FieldType, text: string): unknown {
  if (type === 'string') return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function propertyOf(row: FieldEdit): JsonSchema {
  const [type, example] = [typeOf(row.schema), exampleOf(row.schema)];
  if (row.type === type && row.example === example) return row.schema;
  const { description } = row.schema;
  // The limits of one type mean nothing for another one.
  const next: JsonSchema = row.type === type ? { ...row.schema } : { ...(row.type === 'any' ? {} : { type: row.type }), ...(description === undefined ? {} : { description }) };
  if (row.example === '') {
    delete next.example;
    delete next.examples;
  } else next.example = exampleValue(row.type, row.example);
  return next;
}

/** The JSON Schema of the rows. What no row was edited in stays as it is in the file, in its place. */
export function schemaFrom({ root, rows }: Shape): JsonSchema | undefined {
  const before = rowsOf(root);
  if (alike(rows, before)) return root ?? undefined;
  const properties = Object.fromEntries(rows.map((row) => [row.name.trim(), propertyOf(row)]));
  // The names keep the order they were listed in, also when one of them changed.
  const now = new Map(rows.map((row) => [row.key, row]));
  const listed = requiredOf(root).flatMap((name) => {
    const row = before.find((item) => item.name === name);
    const kept = row === undefined ? undefined : now.get(row.key);
    return row === undefined ? [name] : kept?.required === true ? [kept.name.trim()] : [];
  });
  const required = [...listed, ...rows.filter((row) => row.required && !listed.includes(row.name.trim())).map((row) => row.name.trim())];
  const next: JsonSchema = { ...(root ?? { type: 'object' }), properties };
  if (required.length > 0) next.required = required;
  else delete next.required;
  const bare = Object.keys(next).every((name) => name === 'type' || name === 'properties');
  return rows.length === 0 && bare ? undefined : next;
}

const EXAMPLES: Partial<Record<FieldType, readonly [(value: unknown) => boolean, string]>> = {
  integer: [(value) => Number.isInteger(value), 'a whole number'],
  number: [(value) => typeof value === 'number', 'a number'],
  boolean: [(value) => typeof value === 'boolean', 'true or false'],
};

/** What is wrong with the rows, in one sentence. `what` is the word for one of them. */
export function shapeProblem({ rows }: Shape, what: string): string | null {
  const seen = new Set<string>();
  for (const row of rows) {
    const name = row.name.trim();
    if (name === '') return `Every ${what} needs a name.`;
    if (seen.has(name)) return `The ${what} "${name}" is listed twice.`;
    seen.add(name);
    const rule = EXAMPLES[row.type];
    if (rule !== undefined && row.example !== '' && row.example !== exampleOf(row.schema) && !rule[0](exampleValue(row.type, row.example))) return `The example of "${name}" is not ${rule[1]}.`;
  }
  return null;
}
