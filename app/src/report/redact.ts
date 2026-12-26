/**
 * Takes out of a report what must not leave this computer: secrets, tokens, header values, request bodies, queries,
 * addresses, the home folder and the user name. It hides too much rather than too little: a report goes to a public page.
 */

/** Whose computer this is. A browser does not know it, and then only the usual home folders are found. */
export interface Owner {
  home: string | null;
  user: string | null;
}

const HIDDEN = '<hidden>';
/** Stands for a hidden value until the end: one letter that nobody writes, so a query goes on behind it. */
const MARK = '\ue000';
/** The Rust side cuts a line of the log here, so a line this long can end in half a secret. */
const CUT_AT = 600;

const SECRET_KEY = /pass(?:word|wd|phrase|code)|secret|token|api[-_]?key|access[-_]?key|private[-_]?key|credential|authorization|cookie|signature|csrf|session|jwt/i;
/** Whole names: bodies, and the headers whose name says nothing about a secret. */
const HIDDEN_KEY =
  /^(?:(?:req|request|res|response|raw)?[-_]?(?:body|headers?|payload|form)|variables|pin|otp|x-[\w-]+|host|origin|referer|user-agent|accept(?:-[\w-]+)?|forwarded|via|from|etag|if-[\w-]+|location|content-(?:type|disposition|location))$/i;
const KEY = /\\*["'`]?([\w.-]+)\\*["'`]?\s*[:=]\s*/g;

/**
 * Where the value that starts at `at` ends: a quoted text, or the rest of the line. An object or list that opens on that
 * line belongs to it, also behind a name as Node prints it (`Headers {`, `[Object: null prototype] {`, `Map(2) {`).
 */
function valueEnd(text: string, at: number): number {
  const lineEnd = (from: number) => {
    const line = text.indexOf('\n', from);
    return line === -1 ? text.length : line;
  };
  if (/["'`]/.test(text[at] ?? '')) {
    let end = quoteEnd(text, at);
    if (end === null) return lineEnd(at);
    // Node prints a text of several lines as `'a' +` with the next one below it. A part that was cut goes to the end.
    for (let more = /^\s*\+\s*(?=["'`])/.exec(text.slice(end)); more !== null; more = /^\s*\+\s*(?=["'`])/.exec(text.slice(end))) {
      end = quoteEnd(text, end + more[0].length) ?? text.length;
    }
    return end;
  }
  if (/[{[]/.test(text[at] ?? '') && !/^\[[\w: ]+\] ?\{/.test(text.slice(at, at + 60))) return bracketEnd(text, at);
  let end = lineEnd(at);
  for (let i = at; i < end; i += 1) {
    if (!/[{[]/.test(text[i] ?? '')) continue;
    i = bracketEnd(text, i) - 1;
    end = lineEnd(i);
  }
  return end;
}

/** One past the bracket that closes the one at `at`, or the end of the text when it was cut. */
function bracketEnd(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i += 1) {
    const char = text[i] ?? '';
    if (/["'`]/.test(char)) {
      i = (quoteEnd(text, i) ?? text.length) - 1;
      continue;
    }
    if (/[{[]/.test(char)) depth += 1;
    if (/[}\]]/.test(char)) depth -= 1;
    if (depth === 0) return i + 1;
  }
  return text.length;
}

function quoteEnd(text: string, at: number): number | null {
  for (let i = at + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === text[at]) return i + 1;
  }
  return null;
}

/** Hides the value of every key that names a secret, a header or a body. */
function hideValues(text: string): string {
  let out = '';
  let from = 0;
  for (KEY.lastIndex = 0; ; ) {
    const found = KEY.exec(text);
    if (found === null) return out + text.slice(from);
    const key = found[1] ?? '';
    if (!SECRET_KEY.test(key) && !HIDDEN_KEY.test(key)) continue;
    const at = found.index + found[0].length;
    const end = valueEnd(text, at);
    out += text.slice(from, at) + (end > at ? MARK : '');
    from = Math.max(end, at);
    KEY.lastIndex = from;
  }
}

/** The start of an object or a list with values in it, in JSON or as Node prints it. */
const DATA = /[{[]\s*(?:["'`{[]|[\w$]+:|-?[\d.]+,)/g;
/** What only looks like one: `{{closure}}` in a stack of Rust, and `props['path']` in a line of code. */
const CODE = /^(?:\{\{[\w.]+\}\}|\{\w+#\d+\}|\[(["'`])[\w$.-]+\1\])/;

/** Hides every object and list, also over several lines. Their names say nothing about what they hold. */
function hideData(text: string): string {
  let out = '';
  let from = 0;
  for (DATA.lastIndex = 0; ; ) {
    const found = DATA.exec(text);
    if (found === null) return out + text.slice(from);
    const at = found.index;
    const code = CODE.exec(text.slice(at, at + 80));
    if (code !== null && (code[0].startsWith('{') ? /[\w:]/ : /[\w)\]]/).test(text[at - 1] ?? '')) {
      DATA.lastIndex = at + code[0].length;
      continue;
    }
    out += text.slice(from, at) + MARK;
    from = bracketEnd(text, at);
    DATA.lastIndex = from;
  }
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PREFIX = '(?:\\\\+\\?\\\\+)?';
/** Any home folder: `/Users/x`, `/home/x`, `C:\Users\x`, with one or more separators of either kind. */
const ANY_HOME = new RegExp(`${PREFIX}(?:[a-z]:)?[\\\\/]+(?:Users|home)[\\\\/]+(?:[^\\\\/"'<>|:\\r\\n]{1,40}(?=[\\\\/])|[^\\\\/\\s"'<>|:]+)`, 'gi');

function homePattern(home: string): RegExp | null {
  const parts = home.split(/[\\/]+/).filter(Boolean);
  if (parts.length < 2) return null;
  const names = parts.map((part) => escaped(part).replace(/ /g, '(?: |%20)')).join('[\\\\/]+');
  return new RegExp(`${PREFIX}${/^[a-z]:/i.test(home) ? '' : '[\\\\/]'}${names}(?![\\w-])`, 'gi');
}

// No lookbehind in these patterns: a Mac with an old Safari cannot read one, and then the whole app would not start.
const TOKENS: readonly [RegExp, string][] = [
  [/[\w.%+[\]-]+=[^\s&"<>]*(?:&[\w.%+[\]-]+=[^\s&"<>]*)+/g, HIDDEN],
  [/\b(Bearer|Basic|Digest)\s+[^\s"',;]+/gi, `$1 ${HIDDEN}`],
  [/\beyJ[\w-]{5,}(?:\.[\w-]*)*/g, HIDDEN],
  [/\b(?:(?:mkr|sk|pk|rk|gh[opsu]|npm)_[\w-]+|github_pat_\w+|(?:xox[a-z]|glpat)-[\w-]+|AKIA\w{8,}|AIza[\w-]{8,}|ya29\.[\w.-]+)/g, HIDDEN],
  // A long run of letters and digits is a key, a hash or an id.
  [/(^|[^\w+=-])(?=[\w+=-]*\d)(?=[\w+=-]*[a-z])[\w+=-]{32,}/gi, `$1${HIDDEN}`],
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '<email>'],
  [/(^|[^\w.])(?!127\.|0\.0\.0\.0)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w.])/g, '$1<address>'],
];

export function redact(text: string, owner: Owner): string {
  let out = text.replace(/-----BEGIN [^-]*KEY-----[\s\S]*?(?:-----END [^-]*KEY-----|$)/g, HIDDEN);
  // An error of `JSON.parse` shows a part of what it read: Node and Chrome, then Safari. It goes first, because that part
  // can end anywhere.
  out = out.replace(/(?:\.\.\.)?"[^]{0,300}?"(?:\.\.\.)?(?= is not valid JSON)/g, MARK).replace(/(JSON Parse error: [^"\n]*)"[^\n]*/g, `$1${MARK}`);
  const home = owner.home === null ? null : homePattern(owner.home);
  // `file:///Users/x` keeps the two slashes of the address.
  if (home !== null) out = out.replace(home, '~');
  out = out.replace(ANY_HOME, (found) => `${/^\/\/+[^/]/.test(found) ? '//' : ''}~`);
  // Before the queries: hiding one can take a closing quote with it, and then the end of a value is not found.
  out = hideData(hideValues(out));
  out = out.replace(/(:\/\/)[^\s/@"']+@/g, `$1${HIDDEN}@`);
  // Everything behind the `?` of an address or a path, up to the end of the line when it can go on after a space.
  out = out.replace(/(\/[^\s?#"<>]*)\?[^\s#"<>]+(?: [^\n#"<>]*&[^\n#"<>]*)?/g, `$1?${HIDDEN}`);
  // And a query without a path before it.
  out = out.replace(/\?[^\s=#"<>?]+=[^\s#"<>]*(?: [^\n#"<>]*&[^\n#"<>]*)?/g, `?${HIDDEN}`);
  for (const [pattern, shown] of TOKENS) out = out.replace(pattern, shown);
  if (owner.user !== null && owner.user.length > 1) out = out.replace(new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped(owner.user)}(?![\\p{L}\\p{N}_])`, 'giu'), '$1<user>');
  return out.replaceAll(MARK, HIDDEN);
}

const LEVELS: Readonly<Record<string, string>> = { 10: 'trace', 20: 'debug', 30: 'info', 40: 'warn', 50: 'error', 60: 'fatal' };
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const words = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');

/** One line of the engine's JSON log as text. Only named fields pass: any other can hold what a person's app sent. */
function readable(line: string): string {
  let entry: unknown;
  try {
    entry = JSON.parse(line);
  } catch {
    return '(one line left out: it was too long to check)';
  }
  if (!isRecord(entry)) return '';
  const time = typeof entry.time === 'number' ? new Date(entry.time).toISOString() : words(entry.time);
  const level = LEVELS[words(entry.level)] ?? words(entry.level);
  const error = entry.err ?? entry.error;
  const stack = isRecord(error) ? words(error.stack) || [words(error.type), words(error.message)].filter(Boolean).join(': ') : words(error);
  return [[time, level, words(entry.msg)].filter(Boolean).join(' '), stack].filter(Boolean).join('\n');
}

/** The lines of the engine's log for a report. They are checked together, because a body can go over several lines. */
export function redactLog(lines: readonly string[], owner: Owner): string[] {
  if (lines.length === 0) return [];
  const plain = (line: string) => (line.length >= CUT_AT ? line.replace(/\S*$/, '…') : line);
  const text = lines.map((line) => (line.startsWith('{"') ? readable(line) : plain(line)));
  return redact(text.filter((line) => line !== '').join('\n'), owner).split('\n');
}
