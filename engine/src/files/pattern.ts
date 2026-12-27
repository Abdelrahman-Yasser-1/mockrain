import { Rng } from '../import/generate.ts';

/** A tile of the pattern: nothing, a quarter circle or a triangle in one corner, or a circle. */
export interface Tile {
  shape: 'none' | 'quarter' | 'triangle' | 'circle';
  right: boolean;
  bottom: boolean;
}
export interface Pattern {
  /** The side of a tile in pixels. */
  side: number;
  columns: number;
  tiles: Tile[];
}

const SHAPES: readonly Tile['shape'][] = ['quarter', 'quarter', 'quarter', 'triangle', 'circle', 'none'];
/** The radius of a circle, as a share of its tile. */
export const CIRCLE = 0.36;

/** About 60 tiles, from a seed. A long, thin image has more of them, but never more than fit in it. */
export function patternOf(width: number, height: number, seed: string): Pattern {
  const rng = new Rng(`${seed}:pattern`);
  const side = Math.max(Math.ceil(Math.sqrt((width * height) / 60)), 8, Math.ceil(Math.max(width, height) / 400));
  const columns = Math.ceil(width / side);
  const count = columns * Math.ceil(height / side);
  return { side, columns, tiles: Array.from({ length: count }, () => ({ shape: rng.pick(SHAPES), right: rng.next() < 0.5, bottom: rng.next() < 0.5 })) };
}
