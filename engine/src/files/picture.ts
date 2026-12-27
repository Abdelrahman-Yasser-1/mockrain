import { mix, parseColour, type Rgb } from './colours.ts';
import type { ImagePlan } from './image-plan.ts';
import { ABOVE, letterOf, ROWS, type Letter } from './letters.ts';
import { CIRCLE, patternOf } from './pattern.ts';
import { plateOf } from './svg.ts';
import { layoutText, WHOLE_BELOW } from './text-layout.ts';

/** An image that is painted row by row, so nobody holds all of its pixels. */
export interface Picture {
  width: number;
  height: number;
  /** Paints row `y` as red, green and blue bytes. Rows may be asked in any order. */
  row: (y: number, into: Uint8Array) => void;
}

type Painter = (y: number, into: Uint8Array) => void;

/** Paints the pixels from `from` to `to`, both with a fraction: an edge inside a pixel colours a part of it. */
function span(into: Uint8Array, width: number, from: number, to: number, colour: Rgb): void {
  const left = Math.max(from, 0);
  const right = Math.min(to, width);
  for (let x = Math.floor(left); x < right; x += 1) {
    const share = Math.min(x + 1, right) - Math.max(x, left);
    for (let part = 0; part < 3; part += 1) {
      const at = x * 3 + part;
      const under = into[at] ?? 0;
      into[at] = share >= 1 ? (colour[part] ?? 0) : Math.round(under + ((colour[part] ?? 0) - under) * share);
    }
  }
}

function plainFill(width: number, colour: Rgb): Painter {
  const ready = new Uint8Array(width * 3);
  span(ready, width, 0, width, colour);
  return (_y, into) => into.set(ready);
}

/** The same line as the gradient of the SVG: from the top left corner to the bottom right one. */
function gradientFill(width: number, height: number, from: Rgb, to: Rgb): Painter {
  return (y, into) => {
    const [r, g, b] = mix(from, to, ((y + 0.5) / height + 0.5 / width) / 2);
    const step = 1 / (2 * width);
    const [dr, dg, db] = [(to[0] - from[0]) * step, (to[1] - from[1]) * step, (to[2] - from[2]) * step];
    for (let x = 0; x < width; x += 1) {
      into[x * 3] = r + dr * x + 0.5;
      into[x * 3 + 1] = g + dg * x + 0.5;
      into[x * 3 + 2] = b + db * x + 0.5;
    }
  };
}

function patternFill(plan: ImagePlan, base: Painter, colour: Rgb): Painter {
  const { width, height, seed } = plan;
  const { side, columns, tiles } = patternOf(width, height, seed);
  return (y, into) => {
    base(y, into);
    const row = Math.floor(y / side);
    const down = y + 0.5 - row * side;
    for (let column = 0; column < columns; column += 1) {
      const tile = tiles[row * columns + column];
      if (tile === undefined || tile.shape === 'none') continue;
      const x = column * side;
      if (tile.shape === 'circle') {
        const reach = Math.sqrt(Math.max((CIRCLE * side) ** 2 - (down - side / 2) ** 2, 0));
        span(into, width, x + side / 2 - reach, x + side / 2 + reach, colour);
        continue;
      }
      const away = tile.bottom ? side - down : down;
      const reach = tile.shape === 'quarter' ? Math.sqrt(side * side - away * away) : side - away;
      span(into, width, tile.right ? x + side - reach : x, tile.right ? x + side : x + reach, colour);
    }
  };
}

/** A stroke between two pixels of the font that touch, or a dot, from its left end to its right one. */
interface Stroke {
  x: number;
  y: number;
  dx: number;
  dy: number;
}
/** Half the width of a stroke, in pixels of the font. */
const PEN = 0.52;
const strokes = new WeakMap<Letter, Stroke[]>();

/** The pixels of a letter as strokes with round ends, so a large letter has straight slopes and no steps. */
function strokesOf(letter: Letter): Stroke[] {
  const known = strokes.get(letter);
  if (known !== undefined) return known;
  const ink = (x: number, y: number): boolean => x >= 0 && x < letter.width && y >= 0 && y < ROWS && letter.ink[y * letter.width + x] === 1;
  const found: Stroke[] = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < letter.width; x += 1) {
      if (!ink(x, y)) continue;
      found.push({ x, y, dx: 0, dy: 0 });
      if (ink(x + 1, y)) found.push({ x, y, dx: 1, dy: 0 });
      if (ink(x, y + 1)) found.push({ x, y, dx: 0, dy: 1 });
      // A slope only where no straight way joins the two.
      if (ink(x + 1, y + 1) && !ink(x + 1, y) && !ink(x, y + 1)) found.push({ x, y, dx: 1, dy: 1 });
      if (ink(x + 1, y - 1) && !ink(x + 1, y) && !ink(x, y - 1)) found.push({ x, y, dx: 1, dy: -1 });
    }
  }
  strokes.set(letter, found);
  return found;
}

/** How far a point is from a stroke. */
function distance({ x, y, dx, dy }: Stroke, px: number, py: number): number {
  const length = dx * dx + dy * dy;
  const along = length === 0 ? 0 : Math.min(Math.max(((px - x) * dx + (py - y) * dy) / length, 0), 1);
  return Math.hypot(px - x - along * dx, py - y - along * dy);
}

function words(plan: ImagePlan, under: Painter): Painter {
  const { width } = plan;
  const layout = layoutText(plan.text, width, plan.height, plan.share);
  if (layout === undefined) return under;
  const { unit, lines } = layout;
  const colour = parseColour(plan.textColor);
  const plate = plan.fill === 'pattern' ? plateOf(unit, lines) : undefined;
  const plateColour = parseColour(plan.colors[0]);
  // Small words stand on whole pixels, so they stay sharp.
  const on = (at: number): number => (unit < WHOLE_BELOW ? Math.round(at) : at);
  const letters = lines.flatMap((line) => {
    let x = line.x;
    return line.letters.flatMap((name) => {
      const letter = letterOf(name);
      const at = x;
      x += ((letter?.width ?? 0) + 1) * unit;
      return letter === undefined ? [] : [{ letter, x: on(at), top: on(line.y - ABOVE * unit) }];
    });
  });
  const cover = new Float32Array(width);
  return (y, into) => {
    under(y, into);
    if (plate !== undefined && y + 0.5 > plate.top && y + 0.5 < plate.bottom) span(into, width, plate.left, plate.right, plateColour);
    let [from, to] = [width, 0];
    const reach = PEN + 0.5 / unit;
    for (const { letter, x, top } of letters) {
      const row = (y + 0.5 - top) / unit - 0.5;
      if (row < -reach || row > ROWS - 1 + reach) continue;
      for (const stroke of strokesOf(letter)) {
        if (row < Math.min(stroke.y, stroke.y + stroke.dy) - reach || row > Math.max(stroke.y, stroke.y + stroke.dy) + reach) continue;
        const left = Math.max(Math.floor(x + (stroke.x + 0.5 - reach) * unit), 0);
        const right = Math.min(Math.ceil(x + (stroke.x + stroke.dx + 0.5 + reach) * unit), width);
        for (let at = left; at < right; at += 1) {
          // The edge of a stroke is one pixel of the image wide.
          const share = (PEN - distance(stroke, (at + 0.5 - x) / unit - 0.5, row)) * unit + 0.5;
          if (share > (cover[at] ?? 0)) cover[at] = Math.min(share, 1);
        }
        from = Math.min(from, left);
        to = Math.max(to, right);
      }
    }
    for (let at = from; at < to; at += 1) {
      const share = cover[at] ?? 0;
      if (share > 0) for (let part = 0; part < 3; part += 1) into[at * 3 + part] = Math.round((into[at * 3 + part] ?? 0) * (1 - share) + (colour[part] ?? 0) * share);
      cover[at] = 0;
    }
  };
}

export function paint(plan: ImagePlan): Picture {
  const { width, height } = plan;
  const [first, second] = [parseColour(plan.colors[0]), parseColour(plan.colors[1])];
  const plain = plainFill(width, first);
  const fill = plan.fill === 'gradient' ? gradientFill(width, height, first, second) : plan.fill === 'pattern' ? patternFill(plan, plain, second) : plain;
  return { width, height, row: words(plan, fill) };
}
