import { MAX_CURSOR_LIMIT } from './constants.ts';
import type { Collection, CrudEndpoint, Field } from './schema.ts';
import { checkShape } from './values.ts';

/** One setting of a crud route that cannot work, with its place in the route and what to change. */
export interface CrudProblem {
  path: string[];
  message: string;
}

const WRITES: readonly string[] = ['create', 'update', 'updateAll'];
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

  if (endpoint.single === true) {
    if (endpoint.action !== 'get' && endpoint.action !== 'update') add('single', 'Only get and update work with one row for each person. Remove "single", or change the action.');
    if (endpoint.ownerField === undefined) add('single', 'One row for each person needs "ownerField": the field that holds the id of the signed-in user.');
    if (endpoint.where !== undefined) add('where', 'A "single" route always uses the row of the signed-in user. Remove "where".');
    if (endpoint.partial === false) add('partial', 'A "single" route always changes only the fields it gets. Remove "partial".');
    for (const field of collection.fields) {
      if (!field.required || field.default !== undefined || field.name === endpoint.ownerField || Object.hasOwn(endpoint.set ?? {}, field.name)) continue;
      add('single', `"${field.name}" is required and has no default, so a person who saved nothing has no value for it. Give it a default, or make it optional.`);
    }
  }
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
    if (!WRITES.includes(endpoint.action)) add('set', `A "${endpoint.action}" route writes no values. Use "set" with create, update or updateAll.`);
    checkFixed('set', (field, value) => {
      if (field.name === endpoint.ownerField) return 'ownerField already sets this field to the signed-in user. Remove it here.';
      if (field.unique) return `"${field.name}" is unique, so only one row could hold this value. Use another field.`;
      if (value === null) return field.required ? `"${field.name}" is required and cannot be emptied.` : undefined;
      return checkShape(field, value);
    });
  }
  if (endpoint.listShape === 'cursor') {
    if (endpoint.action !== 'list') add('listShape', 'Only a list has pages. Remove "listShape", or set action to "list".');
    if (endpoint.defaultLimit > MAX_CURSOR_LIMIT) add('defaultLimit', `A cursor page holds at most ${String(MAX_CURSOR_LIMIT)} rows. Use ${String(MAX_CURSOR_LIMIT)} or less.`);
    if (collection.name === 'next') add('listShape', 'The response has its own "next", so a table named "next" cannot use this shape. Rename the table.');
  }
  if (endpoint.partial !== undefined) {
    if (endpoint.action === 'updateAll') add('partial', 'An "updateAll" route always changes only the fields it gets. Remove "partial".');
    else if (endpoint.action !== 'update') add('partial', 'Only an update can be partial. Remove "partial".');
    else if (!endpoint.partial && endpoint.method !== 'PUT') add('partial', `${endpoint.method} always changes only the fields it gets. Use PUT to replace the whole row, or remove "partial".`);
  }
  if (endpoint.reply !== undefined && !REPLIES.includes(endpoint.action)) {
    add('reply', `A "${endpoint.action}" route has to respond with data. Use "reply" on a route that writes, or remove it.`);
  }
  if (endpoint.reply === 'row' && endpoint.action === 'updateAll') {
    add('reply', 'An "updateAll" route has no single row to respond with. Use "success", or remove "reply" to get the number of changed rows.');
  }
  if (endpoint.action === 'values') {
    const field = fields.get(endpoint.field ?? '');
    if (endpoint.field === undefined) add('field', 'A "values" route needs "field": the field whose values it lists.');
    else if (field === undefined) add('field', `Collection "${collection.name}" has no field "${endpoint.field}".`);
    else if (field.type === 'json' || field.type === 'media') add('field', `The values of a ${field.type} field cannot be sorted. Use another field.`);
    else if (endpoint.hiddenFields.includes(field.name)) add('field', `"${field.name}" is one of the hiddenFields of this route. Show it, or use another field.`);
  } else if (endpoint.field !== undefined) add('field', 'Only a "values" route reads "field". Remove it, or set action to "values".');
  if (endpoint.countName !== undefined && endpoint.action !== 'count') add('countName', 'Only a "count" route reads "countName". Remove it, or set action to "count".');
  return problems;
}
