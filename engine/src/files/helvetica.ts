/**
 * The letters of the fonts that every PDF reader has, and how wide they are in Helvetica (the same as Arial), in
 * thousandths of the font size. The letters are those of Windows-1252.
 */

/** 0x80 to 0x9f of Windows-1252. A space marks a byte without a letter. */
const HIGH = '€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ';
const codes = new Map<string, number>(Array.from(HIGH).flatMap((letter, index) => (letter === ' ' ? [] : [[letter, 0x80 + index] as const])));

/** The byte of a letter, or `undefined` when the fonts have no drawing of it. */
export function codeOf(letter: string): number | undefined {
  const code = letter.codePointAt(0) ?? 0;
  if ((code >= 0x20 && code < 0x7f) || (code >= 0xa0 && code <= 0xff)) return letter.length === 1 ? code : undefined;
  return codes.get(letter);
}

/** The letters as the fonts want them: one sign for a letter with its accent, and spaces in place of a tab. */
export const lettersForPdf = (text: string): string[] => Array.from(text.normalize('NFC').replaceAll('\t', '    '));

/** The first letter that the fonts cannot show. */
export const missingInPdf = (text: string): string | undefined => lettersForPdf(text).find((letter) => letter !== '\n' && codeOf(letter) === undefined);

/** Space to tilde. */
const ASCII = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667,
  556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722,
  500, 500, 500, 334, 260, 334, 584,
];
const widths = new Map<string, number>();

/** The width of a letter. One that is not in the fonts counts as wide, so a line with it is never too long. */
export function helveticaWidth(letter: string): number {
  const known = widths.get(letter);
  if (known !== undefined) return known;
  // A letter with an accent is as wide as the one below it.
  const base = letter.normalize('NFD').codePointAt(0) ?? 0;
  const width = ASCII[base - 0x20] ?? (/\p{Script=Arabic}/u.test(letter) ? 600 : 1000);
  // Only the letters of the fonts are kept, so text from requests cannot fill this.
  if (codeOf(letter) !== undefined) widths.set(letter, width);
  return width;
}
