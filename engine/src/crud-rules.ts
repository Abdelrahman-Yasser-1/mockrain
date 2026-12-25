import type { Collection, CrudEndpoint, Field } from './schema.ts';
import { checkShape } from './values.ts';

/** One setting of a crud route that cannot work, with its place in the route and what to change. */
export interface CrudProblem {
  path: string[];
  message: string;
}

const WRITES: readonly string[] = ['create', 'update'];
const REPLIES: readonly string[] = [...WRITES, 'delete'];

/** What is wrong with the row settings of a crud route (T17.N4). Only settings that newer files have are refused here. */
export function crudProblems(endpoint: CrudEndpoint, collection: Collection): CrudProblem[] {
  const problems: CrudProblem[] = [];
  const add = (path: string | string[], message: string): void => void problems.push({ path: typeof path === 'string' ? [path] : path, message });
  const fields = new Map(collection.fields.map((field) => [field.name, field]));

  /** Checks a map of field names to values: real fields, never the owner, values of the right type. */
  const checkFixed = (key: 'where' | 'set', ofField: (field: Field, value: unknown) => string | undefined): void => {
    const entries = Object.entries(endpoint[key] ?? {});
    if (entries.length === 0) add(key, `Name at least one field, or remove "${key}".`);
    for (const [name, value] of entries) {
      const field = fields.get(name);
      const problem = field === undefined ? `Collection "${collection.name}" has no field "${name}".` : ofField(field, value);
      if (problem !== undefined) add([key, name], problem);
    }
  };

  if (endpoint.where !== undefined) {
    if (endpoint.action === 'create') add('where', 'A new row has nothing to filter. Use "set" to give it fixed values.');
    checkFixed('where', (field, value) => {
      if (field.name === endpoint.ownerField) return 'ownerField already keeps this route to the rows of the signed-in user. Remove it here.';
      if (field.type === 'json') return 'A json field cannot be compared. Use another field.';
      if (value === null) return field.required ? `"${field.name}" is required, so it is never empty. Use a value, or make the field optional.` : undefined;
      return checkShape(field, value);
    });
  }
  if (endpoint.set !== undefined) {
    if (!WRITES.includes(endpoint.action)) add('set', `A "${endpoint.action}" route changes nothing. Use "set" with create or update.`);
    checkFixed('set', (field, value) => {
      if (field.name === endpoint.ownerField) return 'ownerField already sets this field to the signed-in user. Remove it here.';
      if (field.unique) return `"${field.name}" is unique, so only one row could hold this value. Use another field.`;
      if (value === null) return field.required ? `"${field.name}" is required and cannot be emptied.` : undefined;
      return checkShape(field, value);
    });
  }
  if (endpoint.partial !== undefined) {
    if (endpoint.action !== 'update') add('partial', 'Only an update can be partial. Remove "partial".');
    else if (!endpoint.partial && endpoint.method !== 'PUT') add('partial', `${endpoint.method} always changes only the fields it gets. Use PUT to replace the whole row, or remove "partial".`);
  }
  if (endpoint.reply !== undefined && !REPLIES.includes(endpoint.action)) {
    add('reply', `A "${endpoint.action}" route has to respond with data. Use "reply" on a route that writes, or remove it.`);
  }
  return problems;
}
