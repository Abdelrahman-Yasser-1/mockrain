import { CSV_COLUMNS_MAX } from './limits.ts';

/**
 * The rows of a table as a person writes them: commas between the values, a line for each row, and quotes around a value
 * that has a comma or a line break. Empty lines are left out. The first row has the names of the columns.
 *
 * A `{{placeholder}}` is a part of its value, also with a comma in it. So a table is cut into values before a request
 * fills them, and nothing that a request sends can start a value or a row.
 */
export function tableOf(text: string): string[][] {
  const rows: string[][] = [[]];
  let [value, quoted] = ['', false];
  const end = (): void => {
    rows.at(-1)?.push(value.trim());
    value = '';
  };
  for (let at = 0; at < text.length; at += 1) {
    const letter = text[at] ?? '';
    const close = text.startsWith('{{', at) ? text.indexOf('}}', at) : -1;
    if (close >= 0) {
      value += text.slice(at, close + 2);
      at = close + 1;
      continue;
    }
    if (quoted && letter === '"' && text[at + 1] === '"') {
      value += letter;
      at += 1;
    } else if (letter === '"' && (quoted || value.trim() === '')) {
      quoted = !quoted;
    } else if (!quoted && letter === ',') {
      end();
    } else if (!quoted && letter === '\n') {
      end();
      rows.push([]);
    } else {
      value += letter;
    }
  }
  end();
  return rows.filter((row) => row.length > 1 || row[0] !== '');
}

/** What is wrong with a table, in words. Nothing that a person wrote is left out without a word. */
export function tableProblem([columns = [], ...rows]: readonly (readonly string[])[]): string | undefined {
  if (columns.length > CSV_COLUMNS_MAX) return `A table has at most ${String(CSV_COLUMNS_MAX)} columns, and this one has ${String(columns.length)}.`;
  const wide = rows.findIndex((row) => row.length > columns.length);
  if (wide < 0) return undefined;
  return `Row ${String(wide + 1)} has ${String(rows[wide]?.length)} values, and the table has ${String(columns.length)} ${columns.length === 1 ? 'column' : 'columns'}. Write quotes around a value with a comma.`;
}
