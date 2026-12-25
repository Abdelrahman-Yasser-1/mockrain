# Mockrain brand

- `mockrain-mark.svg`: the canonical logo mark (indigo colourway), a vector redrawn from the Studio 2 sheet — a
  flowing cyan-to-indigo wave with rain streaks and a drop on an indigo squircle. This is the single source: the app
  (`app/src/assets/brand-mark.svg`), the npm package (`engine/assets/mockrain-mark.svg`, exported as `mockrain/logo.svg`)
  and the docs site all use a copy of it, and the raster icons are rendered from it.
- `mockrain-logo-sheet.png`: the eight-colourway sheet the mark follows. The product uses the indigo mark, top left.
- `mockrain-icon-1024.png`: the app icon, rendered at 1024 px from `mockrain-mark.svg`. `app/src-tauri/app-icon.png`
  is the same file, and `app/src-tauri/icons/` holds the sizes made from it with `yarn workspace mockrain-app tauri icon`.
- `draw-icon.py`: the earlier Pillow redraw, kept for reference; the SVG supersedes it.

- `familiar/`: the artwork of the Familiar design (2026-12-25), a folded ribbon over separate rain strokes: the app
  icon, the ribbon alone, and the wordmark for light and for dark. T17.W1 replaces the mark above with it.

To change the mark, edit the SVG (or regenerate it), copy it to the three locations above, render a 1024 px PNG from it
(any SVG rasteriser, or headless Chromium) to `app/src-tauri/app-icon.png` and `mockrain-icon-1024.png`, then run
`yarn workspace mockrain-app tauri icon app-icon.png` to refresh the icon set.
