# Familiar styles

Use `var(--md-…)` in CSS. In TypeScript use `darkTokens` or `lightTokens` without the prefix.
Dark is the default. The app sets `data-tone="light"` on the root for light mode.
The tests compare both files with `docs/specs/backend-app-v2/designs/8-familiar-tokens.json`.

## Choose a colour

- Use `panel` for the canvas, dialog or card and `ink` for the bar of places, the status bar, a tree, tab strip and table headings.
- Use `chalk` for text and `dim` or `faint` for hints. Keep `ghost` for decoration.
- Use `live` on `live-dim` for hover and selection. Give each status a word or number.
  Use `healthy`, `failed`, `warn`, `machine` or `mock` on its matching tint.
- Use `syntax-key`, `syntax-string` and `syntax-number` on neutral editor surfaces.
- Use `control-border` for fields on neutral surfaces. On a selected tint use `live` for the border.
  Use `line` for separators. Text needs 4.5:1 contrast and control outlines need 3:1.

## Use a control

A plain button has an outline. Add `primary` for the filled action, `ghost` for a quiet action,
`danger` for a destructive action or `sm` for a smaller size. Filled actions use `solid` and
`solid-hover` with `on-solid` in both tones. Use `on-live` only on a `live` fill.

Use `focus` as a box shadow. Where a scrolling parent clips an outer ring, use `shadow-focus` inside.
Mark animated elements with `data-md-motion` for reduced motion.

## Size a screen

The system font comes first. Use `fs-base` (13 px), `fs-sm` (12 px) for quiet text and chips,
`fs-xs` (11 px) for methods and short labels, `fs-page` (22 px) and `fs-title` (18 px) for dialogs.
Use `r1` for buttons, `r2` for fields and tables, `r3` or `r4` for cards and `r5` for dialogs.

The compact rail uses `rail` (80 px) and the header uses `titleBar` (56 px). W2 adds the
`statusBar` (34 px). W3 uses `tree` (234 px), `tabStrip` and `urlBar` (41 px each).
