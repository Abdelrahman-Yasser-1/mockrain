/** The images that the engine makes. */
export const IMAGE_FORMATS = ['png', 'jpeg', 'svg'] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];
/** The documents that the engine makes. */
export const DOCUMENT_FORMATS = ['pdf', 'docx', 'csv', 'txt'] as const;
export type DocumentFormat = (typeof DOCUMENT_FORMATS)[number];
export const FILE_FORMATS = [...IMAGE_FORMATS, ...DOCUMENT_FORMATS] as const;
export type FileFormat = ImageFormat | DocumentFormat;

export const isImage = (format: FileFormat): format is ImageFormat => (IMAGE_FORMATS as readonly string[]).includes(format);

/**
 * What a format is called in a header, and the endings that a file name of it may have. The first one is the usual one.
 * `text` marks a file that a client reads as text.
 */
export const FORMATS: Readonly<Record<FileFormat, { mime: string; endings: readonly string[]; text?: true }>> = {
  png: { mime: 'image/png', endings: ['png'] },
  jpeg: { mime: 'image/jpeg', endings: ['jpg', 'jpeg'] },
  svg: { mime: 'image/svg+xml', endings: ['svg'] },
  pdf: { mime: 'application/pdf', endings: ['pdf'] },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', endings: ['docx'] },
  csv: { mime: 'text/csv', endings: ['csv'], text: true },
  txt: { mime: 'text/plain', endings: ['txt'], text: true },
};

/** The `Content-Type` of a format. Text is always UTF-8. */
export const contentTypeOf = (format: FileFormat): string => `${FORMATS[format].mime}${FORMATS[format].text === true ? '; charset=utf-8' : ''}`;

/** The format that a content type stands for, when it is one of the files that the engine makes. */
export const madeFormat = (mime: string): FileFormat | undefined => FILE_FORMATS.find((format) => FORMATS[format].mime === mime);
