import type { FieldDef } from '../api/types';

/** A field with a value that a table route always uses: a filter (`where`) or a value that every write gets (`set`). */
export interface FixedValue {
  field: string;
  /** How the text is read. It follows the type of the field. */
  kind: 'text' | 'number' | 'boolean' | 'json';
  value: string;
  /** The field is empty (`null`), so there is no value to write. */
  empty: boolean;
}

export const blankFixed = (): FixedValue => ({ field: '', kind: 'text', value: '', empty: false });

/** How the value of a field is written. A relation holds the id of a row, and a file its id as text. */
export const kindOfField = (field: Pick<FieldDef, 'type'> | undefined): FixedValue['kind'] =>
  field?.type === 'number' || field?.type === 'relation' ? 'number' : field?.type === 'boolean' ? 'boolean' : field?.type === 'json' ? 'json' : 'text';

export const fixedRows = (values: Readonly<Record<string, unknown>> | undefined): FixedValue[] =>
  Object.entries(values ?? {}).map(([field, value]) => {
    if (value === null) return { field, kind: 'text', value: '', empty: true };
    if (typeof value === 'string') return { field, kind: 'text', value, empty: false };
    const kind = typeof value === 'number' || typeof value === 'boolean' ? typeof value : 'json';
    return { field, kind: kind === 'number' || kind === 'boolean' ? kind : 'json', value: JSON.stringify(value), empty: false };
  });

function read(row: FixedValue): { value: unknown } | { problem: string } {
  if (row.empty) return { value: null };
  if (row.kind === 'text') return { value: row.value };
  if (row.kind === 'number') return row.value.trim() !== '' && Number.isFinite(Number(row.value)) ? { value: Number(row.value) } : { problem: `${row.field} needs a number.` };
  if (row.kind === 'boolean') return row.value === 'true' || row.value === 'false' ? { value: row.value === 'true' } : { problem: `${row.field} needs true or false.` };
  try {
    return { value: JSON.parse(row.value) as unknown };
  } catch {
    return { problem: `The value of ${row.field} is not valid JSON.` };
  }
}

export function fixedProblem(rows: readonly FixedValue[]): string | undefined {
  const seen = new Set<string>();
  for (const row of rows) {
    if (row.field === '') return 'Pick a field for each value, or remove the row.';
    if (seen.has(row.field)) return `${row.field} is there twice.`;
    seen.add(row.field);
    const made = read(row);
    if ('problem' in made) return made.problem;
  }
  return undefined;
}

/** The values for the file, or `undefined` without any. */
export function fixedRecord(rows: readonly FixedValue[]): Record<string, unknown> | undefined {
  const named = rows.flatMap((row) => {
    const made = read(row);
    return row.field === '' || 'problem' in made ? [] : [[row.field, made.value] as const];
  });
  return named.length === 0 ? undefined : Object.fromEntries(named);
}
