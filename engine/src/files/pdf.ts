import type { DocumentPlan, Paper } from './document-plan.ts';
import { pagesOf, type TextLine } from './document-text.ts';
import { codeOf, helveticaWidth, lettersForPdf } from './helvetica.ts';
import { turnTaker } from './turns.ts';
import { repeatedToEnd, withGap, type Written } from './written.ts';

/** In points: 72 are an inch. */
const PAPER: Readonly<Record<Paper, readonly [number, number]>> = { a4: [595.28, 841.89], letter: [612, 792] };
const MARGIN = 56;
const SIZE = 11;
const LEADING = 16;
const TITLE_SIZE = 20;
const FOOTER_SIZE = 9;

/** Text as hexadecimal, so no letter of it can end the string or start a command. */
const hex = (text: string): string => `<${lettersForPdf(text).map((letter) => (codeOf(letter) ?? 0x20).toString(16).padStart(2, '0')).join('').toUpperCase()}>`;
const hexWide = (text: string): string => `<FEFF${Buffer.from(text, 'utf16le').swap16().toString('hex').toUpperCase()}>`;
const widthOf = (text: string, size: number): number => (lettersForPdf(text).reduce((sum, letter) => sum + helveticaWidth(letter), 0) * size) / 1000;
const number = (value: number): string => String(Math.round(value * 100) / 100);

function contentOf(lines: readonly TextLine[], width: number, height: number, footer: string): string {
  const out = ['BT'];
  let y = height - MARGIN;
  for (const { text: line, title } of lines) {
    const text = line.trimEnd();
    y -= title ? 2 * LEADING : LEADING;
    if (text !== '') out.push(`/${title ? 'F2' : 'F1'} ${String(title ? TITLE_SIZE : SIZE)} Tf 1 0 0 1 ${number(MARGIN)} ${number(y + 4)} Tm ${hex(text)} Tj`);
  }
  if (footer !== '') out.push(`/F1 ${String(FOOTER_SIZE)} Tf 1 0 0 1 ${number((width - widthOf(footer, FOOTER_SIZE)) / 2)} ${number(MARGIN / 2)} Tm ${hex(footer)} Tj`);
  return [...out, 'ET'].join('\n');
}

export async function writePdf(plan: DocumentPlan): Promise<Written> {
  const [short, long] = PAPER[plan.paper];
  const [width, height] = plan.sideways ? [long, short] : [short, long];
  const pages = await pagesOf(
    { ...plan, title: lettersForPdf(plan.title).join(''), ...(plan.text === undefined ? {} : { text: lettersForPdf(plan.text).join('') }) },
    { lines: Math.floor((height - 2 * MARGIN) / LEADING), width: ((width - 2 * MARGIN) * 1000) / SIZE, letter: helveticaWidth, titleLines: 2, titleWidth: (TITLE_SIZE / SIZE) * 1.1 },
  );
  // The second line has four bytes above 127, which tells programs that move files that this one is not text.
  const chunks = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  let at = chunks[0]?.length ?? 0;
  const places: number[] = [];
  const object = (body: string): void => {
    places.push(at);
    const chunk = Buffer.from(`${String(places.length)} 0 obj\n${body}\nendobj\n`, 'latin1');
    chunks.push(chunk);
    at += chunk.length;
  };
  const FIRST = 6;
  const font = (name: string): string => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object(`<< /Type /Pages /Count ${String(pages.length)} /Kids [${pages.map((_, index) => `${String(FIRST + index * 2)} 0 R`).join(' ')}] >>`);
  object(font('Helvetica'));
  object(font('Helvetica-Bold'));
  object(`<< ${plan.title === '' ? '' : `/Title ${hexWide(plan.title)} `}>>`);
  const turn = turnTaker();
  for (const [index, lines] of pages.entries()) {
    const content = contentOf(lines, width, height, pages.length === 1 ? '' : `${String(index + 1)} / ${String(pages.length)}`);
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${number(width)} ${number(height)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${String(FIRST + index * 2 + 1)} 0 R >>`);
    object(`<< /Length ${String(content.length)} >>\nstream\n${content}\nendstream`);
    await turn();
  }
  const count = String(places.length + 1);
  const table = `xref\n0 ${count}\n0000000000 65535 f \n${places.map((place) => `${String(place).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${count} /Root 1 0 R /Info 5 0 R >>\n`;
  // A reader starts at the end, which says where the table is. Comments between the two are never read, and the table
  // stays where it is whatever their length.
  const comment = Buffer.from(`%${' '.repeat(1022)}\n`);
  const file = withGap(Buffer.concat([...chunks, Buffer.from(table, 'latin1')]), Buffer.from(`startxref\n${String(at)}\n%%EOF\n`), 1, (extra) => (extra === 1 ? [Buffer.from('\n')] : [Buffer.from('%'), ...repeatedToEnd(comment, extra - 1)]));
  return { ...file, length: { pages: pages.length } };
}
