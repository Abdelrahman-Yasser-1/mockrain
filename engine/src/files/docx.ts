import type { DocumentPlan, Paper } from './document-plan.ts';
import { pagesOf, type TextLine } from './document-text.ts';
import { helveticaWidth } from './helvetica.ts';
import { xmlText } from './plain-text.ts';
import { turnTaker } from './turns.ts';
import type { Written } from './written.ts';
import { writeZip } from './zip.ts';

/** In twentieths of a point. */
const PAPER: Readonly<Record<Paper, readonly [number, number]>> = { a4: [11_906, 16_838], letter: [12_240, 15_840] };
const MARGIN = 1_120;
const LEADING = 320;
const SIZE = 11;
const TITLE_SIZE = 20;

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';

const TYPES = `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="bin" ContentType="application/octet-stream"/><Override PartName="/word/document.xml" ContentType="${WORD}"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
const RELATIONS = `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${PACKAGE}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;

/** Whether the first letter with a direction runs from right to left. */
const fromRight = (text: string): boolean => /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text);

function paragraph(text: string, title: boolean, newPage: boolean): string {
  const right = fromRight(text);
  const size = String((title ? TITLE_SIZE : SIZE) * 2);
  // The order of these is fixed by the standard.
  const about = `<w:pPr>${newPage ? '<w:pageBreakBefore/>' : ''}${right ? '<w:bidi/>' : ''}<w:spacing w:before="0" w:after="0" w:line="${String(title ? 2 * LEADING : LEADING)}" w:lineRule="exact"/></w:pPr>`;
  const look = `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${title ? '<w:b/><w:bCs/>' : ''}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${right ? '<w:rtl/>' : ''}</w:rPr>`;
  return `<w:p>${about}${text === '' ? '' : `<w:r>${look}<w:t xml:space="preserve">${xmlText(text)}</w:t></w:r>`}</w:p>`;
}

/** Lines that belong together become one paragraph again, so a person can edit the text. */
function pageXml(lines: readonly TextLine[], first: boolean): string {
  const joined: TextLine[] = [];
  for (const line of lines) {
    const last = joined.at(-1);
    if (last?.paragraph === line.paragraph) last.text += line.text;
    else joined.push({ ...line });
  }
  if (joined.length === 0) return paragraph('', false, !first);
  return joined.map(({ text, title }, index) => paragraph(text, title, index === 0 && !first)).join('');
}

export async function writeDocx(plan: DocumentPlan): Promise<Written> {
  const [short, long] = PAPER[plan.paper];
  const [width, height] = plan.sideways ? [long, short] : [short, long];
  const spaces = (text: string): string => text.replaceAll('\t', '    ');
  const pages = await pagesOf(
    { ...plan, title: spaces(plan.title), ...(plan.text === undefined ? {} : { text: spaces(plan.text) }) },
    // Two lines and a little width are kept free: another program may break a line at another word.
    { lines: Math.floor((height - 2 * MARGIN) / LEADING) - 2, width: (((width - 2 * MARGIN) / 20) * 1000 * 0.97) / SIZE, letter: helveticaWidth, titleLines: 2, titleWidth: (TITLE_SIZE / SIZE) * 1.1 },
  );
  const turn = turnTaker();
  const body: string[] = [];
  for (const [index, lines] of pages.entries()) {
    body.push(pageXml(lines, index === 0));
    await turn();
  }
  const margins = ['top', 'right', 'bottom', 'left'].map((side) => ` w:${side}="${String(MARGIN)}"`).join('');
  const size = `<w:pgSz w:w="${String(width)}" w:h="${String(height)}"${plan.sideways ? ' w:orient="landscape"' : ''}/>`;
  const file = await writeZip(
    {
      '[Content_Types].xml': TYPES,
      '_rels/.rels': RELATIONS,
      'docProps/core.xml': `${HEAD}<cp:coreProperties xmlns:cp="${PACKAGE}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xmlText(plan.title)}</dc:title></cp:coreProperties>`,
      'word/document.xml': `${HEAD}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr>${size}<w:pgMar${margins} w:header="560" w:footer="560" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    },
    'word/filling.bin',
  );
  return { ...file, length: { pages: pages.length } };
}
