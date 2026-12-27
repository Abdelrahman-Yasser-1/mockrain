import { fakeValueFor } from '../admin-generate.ts';
import { Fake } from '../fake.ts';
import { Rng } from '../import/generate.ts';
import type { Field } from '../schema.ts';

import type { DocumentPlan } from './document-plan.ts';
import type { Part } from './file-body.ts';
import { FileProblem } from './file-problem.ts';
import { CSV_ROWS, CSV_ROWS_BYTES_MAX } from './limits.ts';
import { tableProblem } from './table-text.ts';
import { turnTaker } from './turns.ts';
import { withGap, type Written } from './written.ts';

const COLUMNS = ['id', 'name', 'email', 'city', 'amount', 'date'];
/** Made-up dates count from here, so the same address gives the same table tomorrow. */
const TODAY = new Date('2026-01-01T00:00:00.000Z');
const NUMBERS = /^lat|^lng$|^lon|price|amount|cost|total|salary|balance|qty|quantity|count|stock|views|likes|rating|stars|score|(^|_|\s)age$/i;
const DATES = /date|(^|_|\s)(on|at)$|birth|deadline|due/i;
/** How many made-up rows a table of an exact length has before they come again. */
const BLOCK_ROWS = 500;

/** A cell as CSV has it. */
const cell = (value: string): string => (/[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
/** A value of a person or a request. One that a table program would run as a formula starts with an apostrophe; a number or a phone does not. */
const safeCell = (value: string): string => cell(/^\s*[=+\-@]/.test(value) && !/^\s*[+-][\d\s().-]*$/.test(value) ? `'${value}` : value);
const lineOf = (cells: readonly string[]): Buffer => Buffer.from(`${cells.join(',')}\r\n`);

const typeOf = (name: string): Field['type'] => (NUMBERS.test(name) ? 'number' : DATES.test(name) ? 'date' : 'string');

export async function writeCsv(plan: DocumentPlan): Promise<Written> {
  const table = plan.table ?? [];
  const problem = tableProblem(table);
  if (problem !== undefined) throw new FileProblem(422, problem, 'text');
  const [names = COLUMNS, ...own] = table;
  const fields = names.map((name) => ({ name: name.replace(/\s+/g, '_'), type: typeOf(name) }) as Field);
  const fake = new Fake(new Rng(`${plan.seed}:rows`), { now: () => TODAY });
  // Rows of the person come first, with empty cells for what they left out.
  const row = (id: number): Buffer => {
    const written = own[id - 1];
    if (written !== undefined) return lineOf(names.map((_, index) => safeCell(written[index] ?? '')));
    return lineOf(fields.map((field) => (/^id$/i.test(field.name) ? String(id) : cell(String(fakeValueFor(field, fake, []) ?? '')))));
  };
  const turn = turnTaker();
  const rows: Buffer[] = [];
  // Without a number, a table is as long as its rows. One of an exact length repeats the made-up rows after them.
  const count = plan.rows ?? (plan.exact ? own.length + BLOCK_ROWS : own.length === 0 ? CSV_ROWS : own.length);
  let size = 0;
  for (let id = 1; id <= count; id += 1) {
    const next = row(id);
    size += next.length;
    if (size > CSV_ROWS_BYTES_MAX) throw new FileProblem(422, `This table is longer than ${CSV_ROWS_BYTES_MAX.toLocaleString('en-US')} bytes. Ask for fewer rows or columns.`, 'rows');
    rows.push(next);
    await turn();
  }
  const head = lineOf(names.map(safeCell));
  if (!plan.exact) return { ...withGap(Buffer.concat([head, ...rows]), Buffer.alloc(0), Number.POSITIVE_INFINITY, () => []), length: { rows: count } };
  // A row of empty cells is the shortest one.
  const shortest = names.length + 1;
  const filling = rows.splice(own.length);
  return withGap(Buffer.concat([head, ...rows]), Buffer.alloc(0), shortest, (extra) => fill(filling, extra, shortest));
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
