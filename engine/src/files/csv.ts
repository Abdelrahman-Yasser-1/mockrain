import { fakeValueFor } from '../admin-generate.ts';
import { Fake } from '../fake.ts';
import { Rng } from '../import/generate.ts';
import type { Field } from '../schema.ts';

import type { DocumentPlan } from './document-plan.ts';
import type { Part } from './file-body.ts';
import { FileProblem } from './file-problem.ts';
import { CSV_COLUMNS_MAX, CSV_ROWS_BYTES_MAX } from './limits.ts';
import { turnTaker } from './turns.ts';
import { withGap, type Written } from './written.ts';

const COLUMNS = 'id,name,email,city,amount,date';
/** Made-up dates count from here, so the same address gives the same table tomorrow. */
const TODAY = new Date('2026-01-01T00:00:00.000Z');
const NUMBERS = /price|amount|cost|total|salary|balance|qty|quantity|count|stock|views|likes|rating|stars|score|(^|_|\s)age$/i;
const DATES = /date|(^|_|\s)(on|at)$|birth|deadline|due/i;
/** How many made-up rows a table of an exact length has before they come again. */
const BLOCK_ROWS = 500;

/** A cell. One that a table program would run as a formula starts with an apostrophe. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) && !/^[+-]?\d+(\.\d+)?$/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** The names of the columns from one line, where quotes keep a comma inside a name. */
function columnsOf(line: string): string[] {
  const names = [...line.matchAll(/\s*(?:"((?:[^"]|"")*)"|([^,]*))\s*(?:,|$)/g)].map((found) => (found[1]?.replaceAll('""', '"') ?? found[2] ?? '').trim());
  // The last match is the empty one at the end of the line.
  return (line.trimEnd().endsWith(',') ? names : names.slice(0, -1)).slice(0, CSV_COLUMNS_MAX);
}

const typeOf = (name: string): Field['type'] => (NUMBERS.test(name) ? 'number' : DATES.test(name) ? 'date' : 'string');

export async function writeCsv(plan: DocumentPlan): Promise<Written> {
  const line = (plan.text ?? '').split('\n').find((text) => text.trim() !== '') ?? COLUMNS;
  const names = columnsOf(line);
  const fields = names.map((name) => ({ name: name.replace(/\s+/g, '_'), type: typeOf(name) }) as Field);
  const fake = new Fake(new Rng(`${plan.seed}:rows`), { now: () => TODAY });
  const row = (id: number): Buffer => Buffer.from(`${fields.map((field) => (/^id$/i.test(field.name) ? String(id) : cell(String(fakeValueFor(field, fake, []) ?? '')))).join(',')}\r\n`);
  const turn = turnTaker();
  const rows: Buffer[] = [];
  const count = plan.rows ?? BLOCK_ROWS;
  let size = 0;
  for (let id = 1; id <= count; id += 1) {
    const next = row(id);
    size += next.length;
    if (size > CSV_ROWS_BYTES_MAX) throw new FileProblem(422, `This table is longer than ${CSV_ROWS_BYTES_MAX.toLocaleString('en-US')} bytes. Ask for fewer rows or columns.`);
    rows.push(next);
    await turn();
  }
  const head = Buffer.from(`${names.map(cell).join(',')}\r\n`);
  // A row of empty cells is the shortest one.
  const shortest = names.length + 1;
  if (plan.rows !== undefined) return withGap(Buffer.concat([head, ...rows]), Buffer.alloc(0), Number.POSITIVE_INFINITY, () => []);
  return withGap(head, Buffer.alloc(0), shortest, (extra) => fill(rows, extra, shortest));
}

/** Rows of `extra` bytes in all. The last one has a cell that is as long as it takes. */
function fill(rows: readonly Buffer[], extra: number, shortest: number): Part[] {
  const block = Buffer.concat(rows);
  let times = Math.floor(extra / block.length);
  let left = extra - times * block.length;
  if (left > 0 && left < shortest) {
    times -= 1;
    left += block.length;
  }
  const rest: Buffer[] = [];
  for (const row of rows) {
    if (left !== row.length && left - row.length < shortest) break;
    rest.push(row);
    left -= row.length;
  }
  if (left > 0) rest.push(Buffer.from(`${'x'.repeat(left - shortest)}${','.repeat(shortest - 2)}\r\n`));
  return [{ block, times }, Buffer.concat(rest)];
}
