import './glyph.css';

const PATHS = {
  close: 'm4 4 8 8m0-8-8 8',
  plus: 'M8 3v10M3 8h10',
  check: 'm3 8.5 3.2 3.2L13 5',
  /** A task that waits: the empty form of `check`. */
  open: 'M13 8A5 5 0 1 1 3 8a5 5 0 0 1 10 0',
  down: 'm4 6 4 4 4-4',
  right: 'm6 4 4 4-4 4',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  copy: 'M6 6h8v8H6zM3.5 10H2V2h8v1.5',
  search: 'M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0m-1.3 3.2L14 14',
} as const;
export type GlyphName = keyof typeof PATHS;

/**
 * The small signs inside buttons and rows. A character such as × or ▾ comes from the font of the computer, so it has
 * another size and weight on each one. These are drawn with the lines of `Icon` and take the colour of their text.
 */
export function Glyph({ name }: Readonly<{ name: GlyphName }>) {
  return (
    <svg className="md-glyph" data-glyph={name} viewBox="0 0 16 16" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
