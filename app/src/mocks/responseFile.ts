import type { FileFormat, ResponseFile } from '../api/types';

/** The engine's limits (`engine/src/files/limits.ts`). A test compares them with the engine's schema. */
const LIMITS = { side: 8_000, pixels: 12_000_000, imageText: 500, pages: 500, rows: 100_000, text: 20_000, title: 200, name: 200, bytes: 500_000_000 } as const;

export const IMAGE_FORMATS = [{ value: 'png', label: 'PNG' }, { value: 'jpeg', label: 'JPEG' }, { value: 'svg', label: 'SVG' }];
export const DOCUMENT_FORMATS = [{ value: 'pdf', label: 'PDF' }, { value: 'docx', label: 'Word (DOCX)' }, { value: 'csv', label: 'Table (CSV)' }, { value: 'txt', label: 'Text (TXT)' }];
export const isImageFormat = (format: FileFormat): boolean => IMAGE_FORMATS.some(({ value }) => value === format);

/**
 * A file as the screen edits it. A number is text, because it can be a dynamic value too. Null is a choice that was
 * never made, so a value that a person wrote stays as it is, also when it is what the backend uses anyway.
 */
export interface FileDraft {
  format: FileFormat;
  width: string;
  height: string;
  style: NonNullable<ResponseFile['style']> | '';
  color: string;
  color2: string;
  textColor: string;
  pages: string;
  rows: string;
  paper: NonNullable<ResponseFile['paper']> | '';
  sideways: boolean | null;
  title: string;
  text: string;
  /** No words at all. Without words and without this, the backend writes some. */
  empty: boolean;
  bytes: string;
  random: NonNullable<ResponseFile['random']> | '';
  name: string;
  download: boolean | null;
}
export type FileField = keyof FileDraft;
export type FileProblems = Partial<Record<FileField, string>>;

/** A picture that needs nothing else. */
export const NEW_FILE: FileDraft = {
  format: 'png', width: '', height: '', style: '', color: '', color2: '', textColor: '', pages: '', rows: '', paper: '', sideways: null, title: '', text: '', empty: false, bytes: '', random: '', name: '', download: null,
};

const DOCUMENTS: readonly FileFormat[] = ['pdf', 'docx', 'csv', 'txt'];
/** The fields that only some formats have, as in the engine (`FIELDS_FOR` in `engine/src/files/file-schema.ts`). */
const ONLY: Partial<Record<FileField, readonly FileFormat[]>> = {
  width: ['png', 'jpeg', 'svg'],
  height: ['png', 'jpeg', 'svg'],
  style: ['png', 'jpeg', 'svg'],
  color: ['png', 'jpeg', 'svg'],
  color2: ['png', 'jpeg', 'svg'],
  textColor: ['png', 'jpeg', 'svg'],
  pages: DOCUMENTS.filter((format) => format !== 'csv'),
  rows: ['csv'],
  paper: ['pdf', 'docx'],
  sideways: ['pdf', 'docx'],
  title: DOCUMENTS.filter((format) => format !== 'csv'),
};
export const hasField = (format: FileFormat, field: FileField): boolean => ONLY[field]?.includes(format) ?? true;

const shown = (value: string | number | undefined): string => (value === undefined ? '' : String(value));

/** A file of `backend.json` as a draft. */
export const fileDraftOf = (file: ResponseFile | undefined): FileDraft =>
  file === undefined
    ? NEW_FILE
    : {
        format: file.format,
        width: shown(file.width),
        height: shown(file.height),
        style: file.style ?? '',
        color: file.colors?.[0] ?? '',
        color2: file.colors?.[1] ?? '',
        textColor: file.textColor ?? '',
        pages: shown(file.pages),
        rows: shown(file.rows),
        paper: file.paper ?? '',
        sideways: file.sideways ?? null,
        title: file.title ?? '',
        text: file.text ?? '',
        empty: file.text === '',
        bytes: shown(file.bytes),
        random: file.random ?? '',
        name: file.name ?? '',
        download: file.download ?? null,
      };

const numberOf = (text: string): number | string => (/^\d+$/.test(text.trim()) ? Number(text) : text.trim());

/** The draft as `backend.json` keeps it: only what was chosen, and only what its format has. */
export function fileOf(draft: FileDraft): ResponseFile {
  const has = (field: FileField) => hasField(draft.format, field);
  const colors = [draft.color.trim(), draft.color2.trim()].filter((colour) => colour !== '');
  const text = draft.text !== '' ? draft.text : draft.empty ? '' : undefined;
  return {
    format: draft.format,
    ...(has('width') && draft.width.trim() !== '' ? { width: numberOf(draft.width) } : {}),
    ...(has('height') && draft.height.trim() !== '' ? { height: numberOf(draft.height) } : {}),
    ...(has('style') && draft.style !== '' ? { style: draft.style } : {}),
    ...(has('color') && colors.length > 0 ? { colors } : {}),
    ...(has('textColor') && draft.textColor.trim() !== '' ? { textColor: draft.textColor.trim() } : {}),
    ...(has('pages') && draft.pages.trim() !== '' ? { pages: numberOf(draft.pages) } : {}),
    ...(has('rows') && draft.rows.trim() !== '' ? { rows: numberOf(draft.rows) } : {}),
    ...(has('paper') && draft.paper !== '' ? { paper: draft.paper } : {}),
    ...(has('sideways') && draft.sideways !== null ? { sideways: draft.sideways } : {}),
    ...(has('title') && draft.title !== '' ? { title: draft.title } : {}),
    ...(text === undefined ? {} : { text }),
    ...(draft.bytes.trim() !== '' ? { bytes: numberOf(draft.bytes) } : {}),
    ...(draft.random === '' ? {} : { random: draft.random }),
    ...(draft.name === '' ? {} : { name: draft.name }),
    ...(draft.download === null ? {} : { download: draft.download }),
  };
}

/** The draft in another format. What the new one does not have is not sent, and comes back with the old one. */
export const withFormat = (draft: FileDraft, format: FileFormat): FileDraft => ({ ...draft, format });

const count = (value: number): string => value.toLocaleString('en-US');

function numberProblem(text: string, max: number, example: string): string | undefined {
  const value = text.trim();
  if (value === '' || /^\{\{[^{}]+\}\}$/.test(value)) return undefined;
  if (/^\d{1,12}$/.test(value) && Number(value) >= 1 && Number(value) <= max) return undefined;
  return `Write a whole number from 1 to ${count(max)}, or a dynamic value such as {{query.${example}}}.`;
}
const colourProblem = (text: string): string | undefined => (text.trim() === '' || /^#[0-9a-fA-F]{6}$/.test(text.trim()) ? undefined : 'Write a colour such as #336699.');
const lengthProblem = (text: string, max: number): string | undefined => (text.length > max ? `Write at most ${count(max)} characters. There are ${count(text.length)} now.` : undefined);

/** What is wrong with a draft, by its field. The backend finds the rest, such as a letter that a format does not have. */
export function fileProblems(draft: FileDraft): FileProblems {
  const image = isImageFormat(draft.format);
  const [width, height] = [Number(draft.width), Number(draft.height)];
  const found: FileProblems = {
    width: numberProblem(draft.width, LIMITS.side, 'width') ?? (width * height > LIMITS.pixels ? `An image has at most ${count(LIMITS.pixels)} pixels, and this one has ${count(width * height)}. Make it smaller.` : undefined),
    height: numberProblem(draft.height, LIMITS.side, 'height'),
    pages: numberProblem(draft.pages, LIMITS.pages, 'pages'),
    rows: numberProblem(draft.rows, LIMITS.rows, 'rows'),
    color: colourProblem(draft.color),
    color2: colourProblem(draft.color2) ?? (draft.color2.trim() !== '' && draft.color.trim() === '' ? 'Choose the first colour too.' : undefined),
    textColor: colourProblem(draft.textColor),
    title: lengthProblem(draft.title, LIMITS.title),
    text: lengthProblem(draft.text, image ? LIMITS.imageText : LIMITS.text),
    bytes: numberProblem(draft.bytes, LIMITS.bytes, 'bytes') ?? (draft.format === 'csv' && draft.bytes.trim() !== '' && draft.rows.trim() !== '' ? 'Use the rows or the exact size, not both.' : undefined),
    name: lengthProblem(draft.name, LIMITS.name),
  };
  return Object.fromEntries((Object.entries(found) as [FileField, string | undefined][]).filter(([field, problem]) => problem !== undefined && hasField(draft.format, field)));
}

/** A field of `backend.json` as the draft calls it. Null for one that has no field here. */
export const draftField = (field: string | null): FileField | null => (field === 'colors' ? 'color' : field !== null && field in NEW_FILE ? (field as FileField) : null);

const TYPES: Readonly<Record<FileFormat, string>> = { png: 'PNG image', jpeg: 'JPEG image', svg: 'SVG image', pdf: 'PDF document', docx: 'Word document', csv: 'CSV table', txt: 'Text file' };
/** What a file is, in words, from its content type. A type without a name of its own stays as it is. */
export function typeName(contentType: string | null): string {
  const type = (contentType ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
  const format = (
    { 'image/png': 'png', 'image/jpeg': 'jpeg', 'image/svg+xml': 'svg', 'application/pdf': 'pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'text/csv': 'csv', 'text/plain': 'txt' } as const satisfies Record<string, FileFormat> as Record<string, FileFormat>
  )[type];
  return format === undefined ? (type === '' ? 'File' : type) : TYPES[format];
}
