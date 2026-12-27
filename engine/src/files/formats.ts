/** The images that the engine makes. */
export const IMAGE_FORMATS = ['png', 'jpeg', 'svg'] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];

/** What a format is called in a header, and the endings that a file name of it may have. The first one is the usual one. */
export const FORMATS: Readonly<Record<ImageFormat, { mime: string; endings: readonly string[] }>> = {
  png: { mime: 'image/png', endings: ['png'] },
  jpeg: { mime: 'image/jpeg', endings: ['jpg', 'jpeg'] },
  svg: { mime: 'image/svg+xml', endings: ['svg'] },
};

/** Whether a content type is one of the files that the engine makes. */
export const isMadeFile = (mime: string): boolean => Object.values(FORMATS).some((format) => format.mime === mime);
