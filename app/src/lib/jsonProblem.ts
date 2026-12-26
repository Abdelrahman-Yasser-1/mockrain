/** Where a JSON text breaks, from line 1 and column 1, and what to do about it. */
export type JsonProblem = Readonly<{ line: number; column: number; message: string }>;

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const NUMBER_LIKE = /[-+.\d][-+.\deE]*/y;
const WORD = /[^\s,:[\]{}"']+/y;
const ESCAPE = /\\(?:["\\/bfnrt]|u[\dA-Fa-f]{4})/y;

/** What `pattern` (sticky) finds at `index`, or an empty text. */
function match(pattern: RegExp, text: string, index: number): string {
  pattern.lastIndex = index;
  return pattern.exec(text)?.[0] ?? '';
}

/** Never seen: the browser refuses a text that is fine here. */
export const UNKNOWN = 'This is not JSON.';

class Broken extends Error {
  readonly index: number;
  constructor(index: number, message: string) {
    super(message);
    this.index = index;
  }
}

/** The index after the text that starts with a quote at `start`. */
function endOfText(text: string, start: number): number {
  let index = start + 1;
  while (index < text.length) {
    const char = text.charAt(index);
    if (char === '"') return index + 1;
    if (char === '\n' || char === '\r') throw new Broken(index, 'A text cannot go over a line end. Write \\n in it.');
    if (char < ' ') throw new Broken(index, 'A text cannot have this control character. Write it as an escape, such as \\t.');
    if (char === '\\') {
      const escape = match(ESCAPE, text, index);
      if (escape === '') throw new Broken(index, 'This is not an escape that JSON knows. Write \\\\ for a backslash.');
      index += escape.length;
    } else index += 1;
  }
  throw new Broken(start, 'This text has no closing quote.');
}

/** The index after a value that is not an object or a list. */
function endOfPlain(text: string, index: number): number {
  const char = text.charAt(index);
  if (char === '"') return endOfText(text, index);
  if (char === "'") throw new Broken(index, 'A text needs double quotes.');
  if (/[-+.\d]/.test(char)) {
    const [number, like] = [match(NUMBER, text, index), match(NUMBER_LIKE, text, index)];
    if (number === '' || number !== like) throw new Broken(index, 'This is not a JSON number.');
    return index + number.length;
  }
  if (',:]}'.includes(char)) throw new Broken(index, 'A value is missing here.');
  const word = match(WORD, text, index);
  if (word === 'true' || word === 'false' || word === 'null') return index + word.length;
  throw new Broken(index, 'This is not a JSON value. A text needs double quotes.');
}

function scan(text: string): void {
  /** The brackets that are open, as the ones that close them. A list, not calls, so deep nesting is no problem. */
  const open: string[] = [];
  let index = 0;
  let wants: 'value' | 'name' | 'next' = 'value';
  /** After an opening bracket the matching one may follow at once. After a comma it may not. */
  let first = false;
  const space = () => {
    while (index < text.length && ' \t\n\r'.includes(text.charAt(index))) index += 1;
    if (text.startsWith('//', index) || text.startsWith('/*', index)) throw new Broken(index, 'JSON has no comments. Remove this one.');
  };
  for (;;) {
    space();
    const close = open.at(-1);
    if (index >= text.length) {
      if (close !== undefined) throw new Broken(index, `The text ends too early: ${close} is missing.`);
      if (wants === 'next') return;
      throw new Broken(index, 'The text is empty.');
    }
    const char = text.charAt(index);
    if (wants === 'next') {
      if (close === undefined) throw new Broken(index, 'Nothing can follow the end of the value.');
      if (char === ',') {
        index += 1;
        wants = close === '}' ? 'name' : 'value';
        first = false;
      } else if (char === close) {
        index += 1;
        open.pop();
      } else if (char === '}' || char === ']') throw new Broken(index, `This closes with ${char}, but ${close} was expected.`);
      else throw new Broken(index, char === ':' ? 'A colon cannot be here.' : 'A comma is missing before this.');
      continue;
    }
    if (char === close && (wants === 'name' || close === ']')) {
      if (!first) throw new Broken(index, `Remove the comma before ${char}.`);
      index += 1;
      open.pop();
      wants = 'next';
      continue;
    }
    if (wants === 'name') {
      if (char !== '"') throw new Broken(index, ',:]}'.includes(char) ? 'A name is missing here.' : 'A name needs double quotes.');
      index = endOfText(text, index);
      space();
      if (index < text.length && text.charAt(index) !== ':') throw new Broken(index, 'A colon is missing after the name.');
      if (index < text.length) index += 1;
      wants = 'value';
      first = false;
      continue;
    }
    if (text.startsWith('{{', index)) throw new Broken(index, 'Put the dynamic value in double quotes: "{{…}}".');
    if (char === '{' || char === '[') {
      open.push(char === '{' ? '}' : ']');
      index += 1;
      wants = char === '{' ? 'name' : 'value';
      first = true;
      continue;
    }
    index = endOfPlain(text, index);
    wants = 'next';
  }
}

/**
 * Where a JSON text breaks, or null when it is JSON. Browsers word this differently and Safari gives no place, so the
 * text is read here (T17.W3c).
 */
export function jsonProblem(text: string): JsonProblem | null {
  try {
    // Much faster than reading it here, and nearly every text is fine.
    JSON.parse(text);
    return null;
  } catch {
    return placeOf(text);
  }
}

function placeOf(text: string): JsonProblem {
  try {
    scan(text);
    return { line: 1, column: 1, message: UNKNOWN };
  } catch (error) {
    if (!(error instanceof Broken)) throw error;
    const before = text.slice(0, error.index).split(/\r\n|\r|\n/);
    return { line: before.length, column: (before.at(-1) ?? '').length + 1, message: error.message };
  }
}
