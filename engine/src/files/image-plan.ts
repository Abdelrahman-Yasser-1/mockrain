import { Fake } from '../fake.ts';
import type { Rng } from '../import/generate.ts';

import { pickColours, readableOn, shadeOf } from './colours.ts';
import type { ImageStyle } from './file-schema.ts';
import type { ImageFormat } from './formats.ts';
import { lettersOf } from './letters.ts';
import { IMAGE_PIXELS_MAX, IMAGE_SIDE_MAX, IMAGE_SIZE, INITIALS_SIZE } from './limits.ts';

/** Everything a writer needs to know: no placeholder is left in it, and every number is inside the limits. */
export interface ImagePlan {
  format: ImageFormat;
  width: number;
  height: number;
  fill: 'plain' | 'gradient' | 'pattern';
  colors: [string, string];
  textColor: string;
  text: string;
  /** How much of the shorter side a capital may take. */
  share: number;
  /** What the shapes of the pattern come from. */
  seed: string;
}

export interface ImageWish {
  format: ImageFormat;
  width?: number | undefined;
  height?: number | undefined;
  style?: ImageStyle | undefined;
  colors?: readonly string[] | undefined;
  textColor?: string | undefined;
  text?: string | undefined;
}

const FILLS = ['plain', 'gradient', 'pattern'] as const;

/** The first letters of the first and the last name. Arabic letters would join, so a space keeps them apart. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter((word) => word !== '');
  const firsts = [words[0], words.length > 1 ? words.at(-1) : undefined].flatMap((word) => (word === undefined ? [] : [lettersOf(word)[0] ?? '']));
  return firsts.map((letter) => (letter === 'ß' ? letter : letter.toUpperCase())).join(firsts.some((letter) => /\p{Script=Arabic}/u.test(letter)) ? ' ' : '');
}

const clamp = (value: number, max: number): number => Math.min(Math.max(Math.trunc(value), 1), max);

/** Fills in what was left out, from the seed, and keeps the size inside the limits. */
export function planImage(wish: ImageWish, rng: Rng): ImagePlan {
  const initials = wish.style === 'initials';
  const usual = initials ? INITIALS_SIZE : IMAGE_SIZE;
  let width = clamp(wish.width ?? usual.width, IMAGE_SIDE_MAX);
  let height = clamp(wish.height ?? usual.height, IMAGE_SIDE_MAX);
  if (width * height > IMAGE_PIXELS_MAX) {
    const smaller = Math.sqrt(IMAGE_PIXELS_MAX / (width * height));
    width = clamp(width * smaller, IMAGE_SIDE_MAX);
    height = clamp(height * smaller, IMAGE_SIDE_MAX);
  }
  // Every value is drawn each time, so choosing one of them does not change the others.
  const picked = pickColours(rng);
  const pickedFill = rng.pick(FILLS);
  const person = new Fake(rng).name();
  const seed = rng.hex(8);
  const [first, second] = wish.colors ?? picked;
  const colors: [string, string] = [first ?? picked[0], second ?? shadeOf(first ?? picked[0])];
  const fill = wish.style === undefined ? pickedFill : wish.style === 'initials' ? (wish.colors?.length === 2 ? 'gradient' : 'plain') : wish.style;
  return {
    format: wish.format,
    width,
    height,
    fill,
    colors,
    // The words of a pattern stand on a plate of the first colour.
    textColor: wish.textColor ?? readableOn(fill === 'gradient' ? colors : [colors[0]]),
    text: initials ? initialsOf(wish.text ?? person) : (wish.text ?? `${String(width)} × ${String(height)}`),
    share: initials ? 0.4 : 0.1,
    seed,
  };
}
