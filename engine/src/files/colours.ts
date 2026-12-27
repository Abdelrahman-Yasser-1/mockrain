import type { Rng } from '../import/generate.ts';

export type Rgb = readonly [number, number, number];

export const parseColour = (hex: string): Rgb => [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
export const colourText = (rgb: Rgb): string => `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: Rgb, b: Rgb, share: number): Rgb => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];

function fromHsl(hue: number, saturation: number, lightness: number): Rgb {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const part = (offset: number): number => {
    const k = (offset + hue / 30) % 12;
    return 255 * (lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [part(0), part(8), part(4)];
}

/** The brightness that the contrast rule of WCAG uses. */
function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Two colours that go together, from the seed. */
export function pickColours(rng: Rng): [string, string] {
  const hue = rng.int(0, 359);
  return [colourText(fromHsl(hue, 0.45, 0.33)), colourText(fromHsl((hue + rng.int(25, 60)) % 360, 0.5, 0.24))];
}

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [17, 17, 17];

/** The second colour when a person gives one: a little darker, or lighter when it is dark already. */
export const shadeOf = (hex: string): string => colourText(mix(parseColour(hex), luminance(parseColour(hex)) < 0.05 ? WHITE : BLACK, 0.3));

/** White or black words: what is easier to read on the colour where it is hardest. */
export function readableOn(colours: readonly string[]): string {
  const levels = colours.map((colour) => luminance(parseColour(colour)));
  const onWhite = Math.min(...levels.map((level) => 1.05 / (level + 0.05)));
  const onBlack = Math.min(...levels.map((level) => (level + 0.05) / (luminance(BLACK) + 0.05)));
  return onWhite >= onBlack ? '#ffffff' : colourText(BLACK);
}
