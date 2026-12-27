/** The limits of the files the engine makes (T17.X1). The guide page `reference-response-files.md` lists them. */

/** The longest side of an image, in pixels. */
export const IMAGE_SIDE_MAX = 8_000;
/** The most pixels of an image: a photo of a phone, 4,000 × 3,000. */
export const IMAGE_PIXELS_MAX = 12_000_000;
/** The size of an image that does not say one. */
export const IMAGE_SIZE = { width: 800, height: 600 } as const;
/** The same, for the initials of a person. */
export const INITIALS_SIZE = { width: 256, height: 256 } as const;
/** The most characters drawn in an image. */
export const IMAGE_TEXT_MAX = 500;
/** The most pages of a document, and the most rows of a table. */
export const DOCUMENT_PAGES_MAX = 500;
export const DOCUMENT_ROWS_MAX = 100_000;
/** The rows of a table that does not say how many. */
export const CSV_ROWS = 100;
export const CSV_COLUMNS_MAX = 50;
/** The rows of a table are all different, so they are in memory. Together they have at most this many bytes. */
export const CSV_ROWS_BYTES_MAX = 32_000_000;
/** The most characters of a document that a person writes, and of its title. */
export const DOCUMENT_TEXT_MAX = 20_000;
export const DOCUMENT_TITLE_MAX = 200;
/** The longest file, in bytes. */
export const FILE_BYTES_MAX = 500_000_000;

/** How many files are made at once, and how many more wait for their turn before a request gets a 503. */
export const FILES_AT_ONCE = 2;
export const FILES_WAITING_MAX = 100;
/** The memory that files made before may use, so the same address is made once. */
export const FILE_CACHE_BYTES = 32 * 1024 * 1024;
/** Making a file gives other requests their turn after this many milliseconds. */
export const TURN_MS = 8;
