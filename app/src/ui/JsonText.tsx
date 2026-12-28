import { Fragment, type ReactNode } from 'react';

import './json-text.css';

/** Above this many characters the text stays plain, so that a place with a long body opens at once. */
const MOST = 50_000;
const TOKEN = /("(?:\\.|[^"\\\n])*")(\s*:)?|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b(?:true|false|null)\b)/g;

type Part = Readonly<{ from: number; to: number; kind: 'key' | 'string' | 'number' }>;

/** The names, texts and numbers of a JSON text, in their order. Everything between them has no colour. */
export function jsonParts(text: string): Part[] {
  if (text.length > MOST || !/^\s*[[{"]/.test(text)) return [];
  return [...text.matchAll(TOKEN)].map((match) => {
    const token = match[1] ?? match[3] ?? '';
    return { from: match.index, to: match.index + token.length, kind: match[1] === undefined ? 'number' : match[2] === undefined ? 'string' : 'key' };
  });
}

/** One stretch of the text with its colours. A part that the stretch cuts keeps its colour on both sides. */
export function jsonRange(text: string, parts: readonly Part[], from: number, to: number): ReactNode {
  const out: ReactNode[] = [];
  let at = from;
  for (const part of parts) {
    if (part.to <= from) continue;
    if (part.from >= to) break;
    const [start, end] = [Math.max(part.from, from), Math.min(part.to, to)];
    if (start > at) out.push(<Fragment key={at}>{text.slice(at, start)}</Fragment>);
    out.push(<span key={start} className={`md-json-${part.kind}`}>{text.slice(start, end)}</span>);
    at = end;
  }
  if (at < to) out.push(<Fragment key={at}>{text.slice(at, to)}</Fragment>);
  return out;
}

/** JSON in the three colours of the editor. A text that is not JSON shows as it is. */
export function JsonText({ text }: Readonly<{ text: string }>) {
  const parts = jsonParts(text);
  return parts.length === 0 ? text : jsonRange(text, parts, 0, text.length);
}
