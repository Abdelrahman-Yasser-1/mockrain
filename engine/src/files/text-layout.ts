import { CAPITAL, letterOf, lettersOf, ROWS } from './letters.ts';

/**
 * Where words go in an image: broken into lines in the middle, as large as fits. The unit is one pixel of the bitmap
 * font, so the raster writers and the SVG writer put the same lines in the same places.
 */
export interface Line {
  letters: string[];
  /** The left edge and the top of a capital, in pixels of the image. */
  x: number;
  y: number;
  width: number;
}
export interface TextLayout {
  /** How many pixels of the image one pixel of the font takes. */
  unit: number;
  lines: Line[];
}

/** From one line to the next, in units: a capital, its accent and a tail, with a little air. */
const LINE = ROWS + 1;
/** Below this many pixels of the image, a pixel of the font takes a whole number of them. */
export const WHOLE_BELOW = 4;
/** The width of a letter that the bitmap font lacks (only an SVG has those): nearly as wide as a line is high. */
const UNKNOWN = 8;
const advance = (letter: string): number => (letterOf(letter)?.width ?? UNKNOWN) + 1;
const widthOf = (letters: readonly string[]): number => letters.reduce((sum, letter) => sum + advance(letter), -1);

/** Breaks a line at its spaces. A word that is wider than the line is broken too, unless `whole` asks to give up. */
function wrap(words: readonly string[][], max: number, whole: boolean): string[][] | undefined {
  const lines: string[][] = [];
  let line: string[] = [];
  for (const word of words) {
    const joined = line.length === 0 ? word : [...line, ' ', ...word];
    if (widthOf(joined) <= max) {
      line = joined;
      continue;
    }
    if (line.length > 0) lines.push(line);
    line = word;
    while (widthOf(line) > max) {
      if (whole || line.length < 2) return whole ? undefined : lines;
      let fits = line.length - 1;
      while (fits > 1 && widthOf(line.slice(0, fits)) > max) fits -= 1;
      lines.push(line.slice(0, fits));
      line = line.slice(fits);
    }
  }
  return [...lines, line];
}

/** Lays out `text` in a box. `share` is how much of the shorter side a capital may take. */
export function layoutText(text: string, width: number, height: number, share: number): TextLayout | undefined {
  const boxWidth = width * 0.88;
  const boxHeight = height * 0.86;
  const paragraphs = text.split('\n').map((line) => line.trim().split(/\s+/).map(lettersOf));
  if (text.trim() === '') return undefined;
  const largest = Math.max((Math.min(width, height) * share) / CAPITAL, 1);
  // Up to a third smaller is better than a line that breaks.
  const longest = Math.max(...paragraphs.map((words) => widthOf(words.flatMap((word, index) => (index === 0 ? word : [' ', ...word])))));
  const unbroken = Math.min(boxWidth / longest, boxHeight / (((paragraphs.length - 1) * LINE + CAPITAL)));
  let wished = unbroken >= largest * 0.66 && unbroken >= 1 ? Math.min(largest, unbroken * 0.999) : largest;
  for (;;) {
    const unit = wished < WHOLE_BELOW ? Math.floor(wished) : wished;
    const smallest = unit <= 1;
    const wrapped = paragraphs.map((words) => wrap(words, boxWidth / unit, !smallest));
    const lines = wrapped.includes(undefined) ? undefined : wrapped.flatMap((found) => found ?? []);
    const room = Math.floor(boxHeight / (LINE * unit) + (LINE - CAPITAL) / LINE);
    if (lines !== undefined && lines.length <= room) return placed(lines, unit, width, height);
    // Letters smaller than this cannot be read, so the text ends with a sign that there is more.
    if (smallest) return lines === undefined || room < 1 ? undefined : placed(shortened(lines, room, boxWidth), unit, width, height);
    wished = Math.max(unit === wished ? wished * 0.93 : unit, 1);
  }
}

function shortened(lines: string[][], room: number, max: number): string[][] {
  const kept = lines.slice(0, room);
  const last = [...(kept.pop() ?? [])];
  while (last.length > 0 && widthOf([...last, '…']) > max) last.pop();
  return [...kept, [...last, '…']];
}

function placed(lines: string[][], unit: number, width: number, height: number): TextLayout | undefined {
  if (lines.every((line) => line.length === 0)) return undefined;
  const block = ((lines.length - 1) * LINE + CAPITAL) * unit;
  return {
    unit,
    lines: lines.map((letters, index) => {
      const lineWidth = Math.max(widthOf(letters), 0) * unit;
      return { letters, x: (width - lineWidth) / 2, y: (height - block) / 2 + index * LINE * unit, width: lineWidth };
    }),
  };
}
