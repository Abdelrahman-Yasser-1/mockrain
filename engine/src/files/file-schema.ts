import { z } from 'zod';

import { tokenize } from '../placeholders.ts';

import { PAPERS } from './document-plan.ts';
import { FILE_FORMATS, isImage, type FileFormat } from './formats.ts';
import { missingInPdf } from './helvetica.ts';
import { missingLetter } from './letters.ts';
import { DOCUMENT_PAGES_MAX, DOCUMENT_ROWS_MAX, DOCUMENT_TEXT_MAX, DOCUMENT_TITLE_MAX, FILE_BYTES_MAX, IMAGE_PIXELS_MAX, IMAGE_SIDE_MAX, IMAGE_TEXT_MAX } from './limits.ts';
import { plainText } from './plain-text.ts';
import { tableOf, tableProblem } from './table-text.ts';

export const IMAGE_STYLES = ['plain', 'gradient', 'pattern', 'initials'] as const;
export type ImageStyle = (typeof IMAGE_STYLES)[number];
const RANDOM = ['same', 'each-request'] as const;

/** Statuses whose response has no content, so it cannot carry a file. */
const hasNoContent = (status: number): boolean => status < 200 || status === 204 || status === 205 || status === 304;

/** A number, or one whole placeholder that a request fills. The engine keeps what comes out of it inside the same limits. */
const numberOrPlaceholder = (max: number, description: string) =>
  z
    .union([z.number().int().min(1).max(max), z.string().regex(/^\{\{[^{}]+\}\}$/, 'Use a number, or one placeholder such as "{{query.size}}".')], {
      error: `Use a whole number from 1 to ${max.toLocaleString('en-US')}, or one placeholder such as "{{query.size}}".`,
    })
    .optional()
    .meta({ description });

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'A colour looks like "#336699".');

/** The part of a text that is the same for every request. */
const fixedText = (text: string): string => plainText(tokenize(text).filter((piece) => typeof piece === 'string').join('\n'), Number.POSITIVE_INFINITY);
/** The same with a letter in place of each value of a request, so the number of values in a row is right. */
const textWithMarks = (text: string): string => plainText(tokenize(text).map((piece) => (typeof piece === 'string' ? piece : 'x')).join(''), Number.POSITIVE_INFINITY);

export const cannotDraw = (format: FileFormat, letter: string): string =>
  isImage(format)
    ? `A ${format} image cannot draw "${letter}". It has Latin letters, digits and the usual signs. Use the format "svg" for other letters.`
    : `A ${format} file cannot show "${letter}". It has the letters of Western Europe. Use the format "docx" for other letters.`;

/** The first letter that a format cannot show. SVG, DOCX and plain text leave the drawing to the reader. */
export const missingFrom = (format: FileFormat, text: string): string | undefined => (format === 'png' || format === 'jpeg' ? missingLetter(text) : format === 'pdf' ? missingInPdf(text) : undefined);

const IMAGES: readonly FileFormat[] = ['png', 'jpeg', 'svg'];
/** The fields that only some formats have. */
const FIELDS_FOR = {
  width: IMAGES,
  height: IMAGES,
  style: IMAGES,
  colors: IMAGES,
  textColor: IMAGES,
  pages: ['pdf', 'docx', 'txt'],
  rows: ['csv'],
  paper: ['pdf', 'docx'],
  sideways: ['pdf', 'docx'],
  title: ['pdf', 'docx', 'txt'],
} satisfies Record<string, readonly FileFormat[]> as Record<'width' | 'height' | 'style' | 'colors' | 'textColor' | 'pages' | 'rows' | 'paper' | 'sideways' | 'title', readonly FileFormat[]>;
const listed = (formats: readonly string[]): string => (formats.length === 1 ? formats.join('') : `${formats.slice(0, -1).join(', ')} and ${formats.at(-1) ?? ''}`);

export const FileSchema = z
  .strictObject({
    format: z.enum(FILE_FORMATS).meta({ description: 'What the engine makes: a `png`, `jpeg` or `svg` image, or a `pdf`, `docx`, `csv` or `txt` document.' }),
    width: numberOrPlaceholder(IMAGE_SIDE_MAX, 'Pixels: a number, or one placeholder such as `{{query.w}}`. 800 when left out (256 for initials).'),
    height: numberOrPlaceholder(IMAGE_SIDE_MAX, 'Pixels: a number, or one placeholder. 600 when left out (256 for initials).'),
    style: z.enum(IMAGE_STYLES).optional().meta({ description: '`plain`: one colour. `gradient`: two colours. `pattern`: shapes in two colours. `initials`: the first letters of the name in `text`, for a person. Left out: one of the first three, always the same for the same address.' }),
    colors: z.array(colour).min(1).max(2).optional().meta({ description: 'One or two colours, as `#336699`. Left out: chosen by the address.' }),
    textColor: colour.optional().meta({ description: 'The colour of the words. Left out: white or black, whichever is easier to read.' }),
    pages: numberOrPlaceholder(DOCUMENT_PAGES_MAX, 'Pages of a pdf, docx or txt: a number, or one placeholder. Left out: as many as `text` needs, or 1.'),
    rows: numberOrPlaceholder(DOCUMENT_ROWS_MAX, 'Rows of a csv below its header: a number, or one placeholder. When left out: as many as `text` has, or 100. Your own rows come first, and made-up ones fill the rest.'),
    paper: z.enum(PAPERS).optional().meta({ description: 'The paper of a pdf or docx: `a4` (the default) or `letter`.' }),
    sideways: z.boolean().optional().meta({ description: 'True: the paper of a pdf or docx is wider than it is high.' }),
    title: z.string().max(DOCUMENT_TITLE_MAX).optional().meta({ description: 'The title of a pdf, docx or txt, in large letters at the top, with placeholders.' }),
    text: z.string().max(DOCUMENT_TEXT_MAX).optional().meta({ description: `The words of the file, with line breaks and placeholders. In an image, at most ${String(IMAGE_TEXT_MAX)} characters; left out: its size; empty: nothing. In a pdf, docx or txt, left out: made-up text, which also fills the rest of \`pages\`. In a csv, the names of the columns with commas between them, and below them your own rows.` }),
    bytes: numberOrPlaceholder(FILE_BYTES_MAX, 'Make the file exactly this long, in bytes. It still opens. For testing downloads and size limits.'),
    random: z.enum(RANDOM).optional().meta({ description: '`same` (the default): the same address and values always give the same file. `each-request`: a new one each time.' }),
    name: z.string().min(1).max(200).optional().meta({ description: 'The name of the file, with placeholders. It always gets the ending of its format.' }),
    download: z.boolean().optional().meta({ description: 'True: a browser saves the file in place of showing it. A browser always saves documents and SVG images.' }),
  })
  .superRefine((file, ctx) => {
    if (typeof file.width === 'number' && typeof file.height === 'number' && file.width * file.height > IMAGE_PIXELS_MAX) {
      ctx.addIssue({ code: 'custom', path: ['width'], message: `An image has at most ${IMAGE_PIXELS_MAX.toLocaleString('en-US')} pixels. Make the width or the height smaller.` });
    }
    for (const [field, formats] of Object.entries(FIELDS_FOR)) {
      if (file[field as keyof typeof FIELDS_FOR] === undefined || formats.includes(file.format)) continue;
      ctx.addIssue({ code: 'custom', path: [field], message: `"${field}" is for ${listed(formats)}. Remove it, or use another format.` });
    }
    if (file.rows !== undefined && file.bytes !== undefined) ctx.addIssue({ code: 'custom', path: ['rows'], message: 'Use "rows" or "bytes", not both. A table of an exact length has as many rows as fit in it.' });
    if (isImage(file.format) && (file.text?.length ?? 0) > IMAGE_TEXT_MAX) ctx.addIssue({ code: 'custom', path: ['text'], message: `The text of an image has at most ${String(IMAGE_TEXT_MAX)} characters.` });
    for (const field of ['title', 'text'] as const) {
      const missing = missingFrom(file.format, fixedText(file[field] ?? ''));
      if (missing !== undefined) ctx.addIssue({ code: 'custom', path: [field], message: cannotDraw(file.format, missing) });
    }
    const problem = file.format === 'csv' ? tableProblem(tableOf(textWithMarks(file.text ?? ''))) : undefined;
    if (problem !== undefined) ctx.addIssue({ code: 'custom', path: ['text'], message: problem });
  })
  .meta({ title: 'ResponseFile', description: 'A file that the engine makes and sends in place of a JSON body. The success wrapper never wraps it.' });
export type ResponseFile = z.infer<typeof FileSchema>;

/** What a scenario and a fixed route share: a body or a file, and a status that can carry it. */
export function checkResponseFile(response: { body?: unknown; file?: ResponseFile | undefined; status?: number | undefined }, ctx: z.RefinementCtx): void {
  if (response.file === undefined) return;
  if (response.body !== undefined) ctx.addIssue({ code: 'custom', path: ['file'], message: 'A response has a "body" or a "file", not both. Remove one of them.' });
  if (response.status !== undefined && hasNoContent(response.status)) ctx.addIssue({ code: 'custom', path: ['file'], message: `A ${String(response.status)} response has no content, so it cannot have a file. Use another status.` });
}
