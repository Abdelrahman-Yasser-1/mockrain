/**
 * The bitmap font of the PNG and JPEG writers, drawn for this project: Latin letters, digits and the usual signs, with
 * the accents of German, French and Spanish. A letter is up to 5 pixels wide. Its rows go down from the top of a capital;
 * a capital has 7 rows, a small letter starts at the third, and rows 8 and 9 go below the line.
 */
const LETTERS: Readonly<Record<string, string>> = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.###. #...# #.... #.... #.... #...# .###.',
  D: '####. #...# #...# #...# #...# #...# ####.',
  E: '##### #.... #.... ####. #.... #.... #####',
  F: '##### #.... #.... ####. #.... #.... #....',
  G: '.###. #...# #.... #.### #...# #...# .###.',
  H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '### .#. .#. .#. .#. .#. ###',
  J: '..### ...#. ...#. ...#. ...#. #..#. .##..',
  K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
  L: '#.... #.... #.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  N: '#...# ##..# ##..# #.#.# #..## #..## #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  P: '####. #...# #...# ####. #.... #.... #....',
  Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  V: '#...# #...# #...# #...# .#.#. .#.#. ..#..',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
  X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
  Z: '##### ....# ...#. ..#.. .#... #.... #####',
  a: '..... ..... .###. ....# .#### #...# .####',
  b: '#.... #.... ####. #...# #...# #...# ####.',
  c: '..... ..... .###. #...# #.... #...# .###.',
  d: '....# ....# .#### #...# #...# #...# .####',
  e: '..... ..... .###. #...# ##### #.... .####',
  f: '..## .#.. #### .#.. .#.. .#.. .#..',
  g: '..... ..... .#### #...# #...# #...# .#### ....# .###.',
  h: '#.... #.... #.##. ##..# #...# #...# #...#',
  i: '# . # # # # #',
  j: '..# ... ..# ..# ..# ..# ..# #.# .#.',
  k: '#... #... #..# #.#. ##.. #.#. #..#',
  l: '#. #. #. #. #. #. ##',
  m: '..... ..... ##.#. #.#.# #.#.# #.#.# #.#.#',
  n: '..... ..... #.##. ##..# #...# #...# #...#',
  o: '..... ..... .###. #...# #...# #...# .###.',
  p: '..... ..... ####. #...# #...# #...# ####. #.... #....',
  q: '..... ..... .#### #...# #...# #...# .#### ....# ....#',
  r: '.... .... #.## ##.. #... #... #...',
  s: '..... ..... .#### #.... .###. ....# ####.',
  t: '.#.. .#.. #### .#.. .#.. .#.. ..##',
  u: '..... ..... #...# #...# #...# #..## .##.#',
  v: '..... ..... #...# #...# #...# .#.#. ..#..',
  w: '..... ..... #...# #.#.# #.#.# #.#.# .#.#.',
  x: '..... ..... #...# .#.#. ..#.. .#.#. #...#',
  y: '..... ..... #...# #...# #...# #...# .#### ....# .###.',
  z: '..... ..... ##### ...#. ..#.. .#... #####',
  '0': '.###. #...# #..## #.#.# ##..# #...# .###.',
  '1': '.#. ##. .#. .#. .#. .#. ###',
  '2': '.###. #...# ....# ...#. ..#.. .#... #####',
  '3': '####. ....# ....# .###. ....# ....# ####.',
  '4': '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
  '5': '##### #.... ####. ....# ....# #...# .###.',
  '6': '..##. .#... #.... ####. #...# #...# .###.',
  '7': '##### ....# ...#. ..#.. .#... .#... .#...',
  '8': '.###. #...# #...# .###. #...# #...# .###.',
  '9': '.###. #...# #...# .#### ....# ...#. .##..',
  ' ': '... ... ... ... ... ... ...',
  '.': '. . . . . . #',
  ',': '.. .. .. .. .. .. .# #.',
  ':': '. . # . . . #',
  ';': '.. .. .# .. .. .. .# #.',
  '!': '# # # # # . #',
  '?': '.###. #...# ....# ...#. ..#.. ..... ..#..',
  "'": '# # . . . . .',
  '"': '#.# #.# ... ... ... ... ...',
  '`': '#. .# .. .. .. .. ..',
  '-': '... ... ... ### ... ... ...',
  '_': '..... ..... ..... ..... ..... ..... ..... #####',
  '+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
  '*': '..... #.#.# .###. ##### .###. #.#.# .....',
  '/': '....# ....# ...#. ..#.. .#... #.... #....',
  '\\': '#.... #.... .#... ..#.. ...#. ....# ....#',
  '|': '# # # # # # # # #',
  '=': '.... .... #### .... #### .... ....',
  '<': '...# ..#. .#.. #... .#.. ..#. ...#',
  '>': '#... .#.. ..#. ...# ..#. .#.. #...',
  '(': '.# #. #. #. #. #. .#',
  ')': '#. .# .# .# .# .# #.',
  '[': '## #. #. #. #. #. ##',
  ']': '## .# .# .# .# .# ##',
  '{': '.## .#. .#. #.. .#. .#. .##',
  '}': '##. .#. .#. ..# .#. .#. ##.',
  '#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
  $: '..#.. .#### #.#.. .###. ..#.# ####. ..#..',
  '%': '##..# ##..# ...#. ..#.. .#... #..## #..##',
  '&': '.##.. #..#. #.#.. .#... #.#.# #..#. .##.#',
  '@': '.###. #...# #.### #.#.# #.### #.... .###.',
  '^': '..#.. .#.#. #...# ..... ..... ..... .....',
  '~': '..... ..... .#..# #.#.# #..#. ..... .....',
  ß: '.##.. #..#. #..#. #.##. #...# #...# #.##.',
  ẞ: '####. #...# #..#. #.##. #...# #...# #.##.',
  Æ: '.#### #.#.. #.#.. ####. #.#.. #.#.. #.###',
  æ: '..... ..... ##.#. ..#.# .#### #.#.. .#.##',
  Œ: '.#### #.#.. #.#.. #.##. #.#.. #.#.. .####',
  œ: '..... ..... .#.#. #.#.# #.### #.#.. .#.##',
  Ø: '.###. #...# #..## #.#.# ##..# #...# .###.',
  ø: '..... ..... .###. #..## #.#.# ##..# .###.',
  '¿': '..#.. ..... ..#.. .#... #.... #...# .###.',
  '¡': '# . # # # # #',
  '«': '..... ..... .#..# #..#. .#..# ..... .....',
  '»': '..... ..... #..#. .#..# #..#. ..... .....',
  '‘': '.# #. .. .. .. .. ..',
  '’': '.# #. .. .. .. .. ..',
  '‚': '.. .. .. .. .. .. .# #.',
  '“': '.#.# #.#. .... .... .... .... ....',
  '”': '.#.# #.#. .... .... .... .... ....',
  '„': '.... .... .... .... .... .... .#.# #.#.',
  '–': '.... .... .... #### .... .... ....',
  '—': '..... ..... ..... ##### ..... ..... .....',
  '…': '..... ..... ..... ..... ..... ..... #.#.#',
  '·': '. . . # . . .',
  '•': '... ... ### ### ### ... ...',
  '×': '..... ..... #...# .#.#. ..#.. .#.#. #...#',
  '÷': '..... ..#.. ..... ##### ..... ..#.. .....',
  '°': '.#. #.# .#. ... ... ... ...',
  '€': '..### .#... ####. .#... ####. .#... ..###',
  '£': '..##. .#..# .#... ###.. .#... .#... #####',
  '§': '.### #... .##. #..# .##. ...# ###.',
  '©': '.###. #...# #.### ##..# #.### #...# .###.',
  '®': '.###. #...# ##.## #.#.# ##.## #...# .###.',
  '™': '##### .#.## .#.## ..... ..... ..... .....',
};
/** Under an accent, an `i` or a `j` has no dot. */
const DOTLESS: Readonly<Record<string, string>> = { i: '. . # # # # #', j: '... ... ..# ..# ..# ..# ..# #.# .#.' };

/** Accents, as the characters that follow a letter in decomposed text: two rows above it, or below the line. */
const ACCENTS: Readonly<Record<string, { rows: string; below?: true }>> = {
  '\u0300': { rows: '#.. .#.' },
  '\u0301': { rows: '..# .#.' },
  '\u0302': { rows: '.#. #.#' },
  '\u0303': { rows: '.#.# #.#.' },
  '\u0308': { rows: '... #.#' },
  '\u0327': { rows: '.#. ##.', below: true },
};

/** Rows of a letter from the highest accent to the lowest tail. The top of a capital is `ABOVE`. */
export const ROWS = 12;
export const ABOVE = 3;
/** The rows of a capital. */
export const CAPITAL = 7;

export interface Letter {
  width: number;
  /** `ROWS` rows of `width` pixels, 1 where there is ink. */
  ink: Uint8Array;
}

const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
/** What a person sees as letters: a letter keeps its accents, an emoji is one. */
export const lettersOf = (text: string): string[] => Array.from(segments.segment(text), ({ segment }) => segment);

const drawn = new Map<string, Letter | undefined>();

/** A letter with its accents, or `undefined` when the font has no drawing of it. */
export function letterOf(letter: string): Letter | undefined {
  if (drawn.has(letter)) return drawn.get(letter);
  const made = draw(letter);
  // Only what the font has is kept, so text from requests cannot fill the memory.
  if (made !== undefined) drawn.set(letter, made);
  return made;
}

function draw(letter: string): Letter | undefined {
  // `ø` and the like have no decomposition and have drawings of their own.
  const [base = '', ...marks] = letter === '\u00a0' || letter === '\t' ? [' '] : Array.from(letter.normalize('NFD'));
  const accents = marks.map((mark) => ACCENTS[mark]);
  if (!Object.hasOwn(LETTERS, base) || accents.includes(undefined)) return undefined;
  const art = (accents.some((accent) => accent?.below === undefined) ? DOTLESS[base] : undefined) ?? LETTERS[base] ?? '';
  const rows = art.split(' ');
  const inkWidth = rows[0]?.length ?? 0;
  const width = Math.max(inkWidth, ...accents.map((accent) => accent?.rows.indexOf(' ') ?? 0));
  const ink = new Uint8Array(width * ROWS);
  const put = (lines: readonly string[], top: number): void => {
    const left = Math.floor((width - (lines[0]?.length ?? 0)) / 2);
    lines.forEach((line, y) => {
      for (let x = 0; x < line.length; x += 1) if (line[x] === '#') ink[(top + y) * width + left + x] = 1;
    });
  };
  put(rows, ABOVE);
  const highest = rows.findIndex((line) => line.includes('#'));
  let above = ABOVE + highest - 3;
  for (const accent of accents) {
    if (accent === undefined) continue;
    put(accent.rows.split(' '), accent.below === true ? ABOVE + CAPITAL : Math.max(above, 0));
    if (accent.below === undefined) above -= 2;
  }
  return { width, ink };
}

/** The first letter the font cannot draw, or `undefined` when it has them all. */
export const missingLetter = (text: string): string | undefined => lettersOf(text).find((letter) => !/^[\r\n]+$/.test(letter) && letterOf(letter) === undefined);
