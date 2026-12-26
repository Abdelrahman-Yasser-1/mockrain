import { BRAND } from '../brand';
import { redact, redactLog } from './redact';

/** What the Rust side, or the browser, says about this computer. `home` and `user` are only used to take them out. */
export interface SystemInfo {
  version: string;
  system: string;
  systemVersion: string;
  processor: string;
  home: string | null;
  user: string | null;
}

/**
 * What went wrong: the window (React), the engine of a backend, the app itself (a panic of the Rust side), or an app
 * that ended without closing and left no reason.
 */
export interface Problem {
  kind: 'window' | 'engine' | 'app' | 'closed';
  message: string;
  stack: string;
  log: readonly string[];
}

export interface Report {
  title: string;
  body: string;
}

const NAMES: Readonly<Record<Problem['kind'], string>> = {
  window: 'The window stopped working',
  engine: 'The engine of a backend stopped by itself',
  app: 'The app crashed',
  closed: 'The app did not close normally',
};
const LOG_LINES = 40;
const TITLE_LENGTH = 120;

/** Text in a box, so GitHub shows it as it is. A fence inside it would end the box early. */
const box = (text: string) => `\`\`\`text\n${text.replaceAll('```', "'''")}\n\`\`\``;

/** The report as a person reads and sends it. Everything that comes from this computer is redacted here. */
export function makeReport(problem: Problem, system: SystemInfo): Report {
  // The last words of an engine are lines of its log, so they go through the same stricter check. One can stand behind
  // the app's own sentence.
  const clean = (text: string) => (problem.kind === 'engine' ? redactLog(text.replace(/ (?=\{")/g, '\n').split('\n'), system).join('\n') : redact(text, system));
  const message = clean(problem.message).trim();
  const firstLine = (message.split('\n')[0] ?? '').trim();
  const stack = clean(problem.stack).trim();
  const what = stack.includes(message) ? stack : `${message}\n${stack}`.trim();
  const log = redactLog(problem.log, system).slice(-LOG_LINES).join('\n');
  const title = [NAMES[problem.kind], firstLine].filter(Boolean).join(': ');
  return {
    title: title.length > TITLE_LENGTH ? `${title.slice(0, TITLE_LENGTH - 1)}…` : title,
    body: [
      'What I did before it happened: ',
      `App: ${system.version}\nSystem: ${system.system} ${system.systemVersion} (${system.processor})`,
      `What broke:\n${what === '' ? 'No details were kept.' : box(what)}`,
      ...(log === '' ? [] : [`Last lines of the engine's log:\n${box(log)}`]),
    ].join('\n\n'),
  };
}

/** The longest address the system hands to a browser. Windows stops at 2,083 characters; GitHub itself near 8,000. */
export const urlLimit = (system: string): number => (system === 'Windows' ? 2000 : 6000);

const NEW_ISSUE = `${BRAND.docker.sourceUrl}/issues/new`;
const CUT_NOTE = '\n\n(The text was cut here. Copy the whole report in the app and paste it over this.)';

/** The page of a new issue with the report filled in, cut so that the whole address fits in `limit` characters. */
export function issueUrl(title: string, body: string, limit: number): { url: string; cut: boolean } {
  // Half an emoji cannot be written in an address.
  const encode = (text: string) => encodeURIComponent(text.replace(/\p{Surrogate}/gu, '\ufffd'));
  const address = (text: string) => `${NEW_ISSUE}?title=${encode(Array.from(title).slice(0, TITLE_LENGTH).join(''))}&body=${encode(text)}`;
  if (address(body).length <= limit) return { url: address(body), cut: false };
  const letters = Array.from(body);
  let fits = 0;
  let tooLong = letters.length + 1;
  while (tooLong - fits > 1) {
    const middle = Math.floor((fits + tooLong) / 2);
    if (address(letters.slice(0, middle).join('') + CUT_NOTE).length <= limit) fits = middle;
    else tooLong = middle;
  }
  return { url: address(letters.slice(0, fits).join('') + CUT_NOTE), cut: true };
}
