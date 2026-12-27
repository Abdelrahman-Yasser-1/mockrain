import { Fake } from '../fake.ts';
import { Rng } from '../import/generate.ts';

import type { DocumentPlan } from './document-plan.ts';
import { DOCUMENT_PAGES_MAX } from './limits.ts';
import { turnTaker } from './turns.ts';

/** A line of a page. `paragraph` is the same number for the lines that belong together. A space at its end is where it broke. */
export interface TextLine {
  text: string;
  title: boolean;
  paragraph: number;
}

export interface PageShape {
  /** How many lines a page has. */
  lines: number;
  /** The most width of a line, and the width of a letter, in the same unit. */
  width: number;
  letter: (letter: string) => number;
  /** A line of the title takes this many lines, and is this much wider. */
  titleLines: number;
  titleWidth: number;
}

/** Breaks one line of text after its spaces, or inside a word that is wider than a page. Together the parts are the line. */
export function breakLine(text: string, max: number, letter: (letter: string) => number): string[] {
  const letters = Array.from(text);
  const lines: string[] = [];
  let [start, width, space] = [0, 0, -1];
  for (let at = 0; at < letters.length; at += 1) {
    const one = letters[at] ?? '';
    width += letter(one);
    if (one === ' ') space = at;
    if (width <= max || at === start) continue;
    // Break after the last space of this line, or before this letter.
    const end = space > start ? space + 1 : at;
    lines.push(letters.slice(start, end).join(''));
    start = end;
    space = -1;
    width = 0;
    for (let again = start; again <= at; again += 1) width += letter(letters[again] ?? '');
  }
  return [...lines, letters.slice(start).join('')];
}

/** The pages of a document: the title, the words of the person, and made-up text for the rest. */
export async function pagesOf(plan: DocumentPlan, shape: PageShape): Promise<TextLine[][]> {
  const turn = turnTaker();
  const pages: TextLine[][] = [];
  let [page, room, paragraph]: [TextLine[], number, number] = [[], shape.lines, 0];
  const most = plan.pages ?? (plan.text === undefined ? 1 : DOCUMENT_PAGES_MAX);
  const next = (): boolean => {
    if (pages.length + 1 >= most) return false;
    pages.push(page);
    [page, room] = [[], shape.lines];
    return true;
  };
  /** Puts a line on the page, or on the next one. `false` when the document is full. */
  const put = (text: string, title = false): boolean => {
    const takes = title ? shape.titleLines : 1;
    if (room < takes && !next()) return false;
    page.push({ text, title, paragraph });
    room -= takes;
    return true;
  };
  const write = (text: string, title = false): boolean => {
    paragraph += 1;
    return breakLine(text, title ? shape.width / shape.titleWidth : shape.width, shape.letter).every((line) => put(line, title));
  };

  let full = false;
  if (plan.title !== '') full = !write(plan.title, true) || !write('');
  for (const line of plan.text === undefined || plan.text === '' ? [] : plan.text.split('\n')) {
    if (full) break;
    full = !write(line);
    await turn();
  }
  if (full && plan.text !== undefined) {
    // There is more than the pages hold: the last line says so.
    const last = page.at(-1);
    if (last !== undefined) last.text = `${breakLine(last.text, shape.width - shape.letter('…'), shape.letter)[0]?.trimEnd() ?? ''}…`;
  }
  // A text of the person that is not told its pages ends where it ends. An empty one keeps its pages empty.
  const madeUp = plan.text === undefined || (plan.text !== '' && plan.pages !== undefined);
  const fake = new Fake(new Rng(`${plan.seed}:text`));
  if (madeUp && !full && page.length > 0 && page.at(-1)?.text !== '') full = !write('');
  while (madeUp && !full) {
    full = !write(fake.paragraph()) || !write('');
    await turn();
  }
  while (plan.pages !== undefined && next());
  return [...pages, page];
}
