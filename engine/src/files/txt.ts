import { Fake } from '../fake.ts';
import { Rng } from '../import/generate.ts';

import type { DocumentPlan } from './document-plan.ts';
import { breakLine, pagesOf } from './document-text.ts';
import { repeated, repeatedToEnd, withGap, type Written } from './written.ts';

const WIDTH = 80;
const LINES = 60;
const one = (): number => 1;

/** Text in UTF-8. A form feed stands between two pages, as printers know it. */
export async function writeTxt(plan: DocumentPlan): Promise<Written> {
  const free = plan.exact && plan.pages === undefined;
  // With only a length, made-up text fills the file up to its last byte.
  const pages = await pagesOf(free && plan.text === undefined ? { ...plan, text: '' } : plan, { lines: LINES, width: WIDTH, letter: one, titleLines: 2, titleWidth: 1 });
  const text = pages
    .map((lines) => lines.map(({ text: line, title }, index) => (title && lines[index + 1]?.title !== true ? `${line.trimEnd()}\n${'='.repeat(Array.from(line.trimEnd()).length)}\n` : `${line.trimEnd()}\n`)).join(''))
    .join('\f');
  const fake = new Fake(new Rng(`${plan.seed}:filling`));
  const words = Array.from({ length: 200 }, () => `${breakLine(fake.paragraph(), WIDTH, one).map((line) => line.trimEnd()).join('\n')}\n\n`).join('');
  const filling = Buffer.from(free ? words : `${' '.repeat(WIDTH - 1)}\n`);
  const file = withGap(Buffer.from(text), Buffer.alloc(0), 1, (extra) => (free ? repeated : repeatedToEnd)(filling, extra));
  return free ? file : { ...file, length: { pages: pages.length } };
}
