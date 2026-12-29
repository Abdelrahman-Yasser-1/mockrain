# Mockrain artwork

The icon is **Ice**: the desktop app, the browser tab, the package and everything in light mode. **Silver** is the same
shape for dark mode (`icon-dark.svg`, `mark-dark.svg`, `wordmark-dark.svg`), where the white tile of Ice is too bright.

Use the original SVG files in `familiar/`. The two wordmarks include the ribbon and the name as paths.
The app copies both to `app/src/assets/` and follows the app tone. The project README follows the browser tone.

Use `icon.svg` for the compact sidebar and browser tab. Its light tile keeps the ribbon visible on either background.
The app shows `icon-dark.svg` in dark mode, as `app/src/assets/brand-mark-dark.svg`.
Copy it unchanged to `mockrain-mark.svg`, `app/src/assets/brand-mark.svg`, `engine/assets/mockrain-mark.svg`
(the package export) and `docs-site/src/app/icon.svg`. Use `mark.svg` for the artwork without the tile.

To refresh the desktop icons, open the icon SVG as an image in Chromium with Playwright. Set the image and viewport
to a 1024 px square with no body margin. Take a PNG screenshot with `omitBackground` enabled. Save it as
`mockrain-icon-1024.png` here and `app/src-tauri/app-icon.png`. Run
`yarn workspace mockrain-app tauri icon src-tauri/app-icon.png` and keep the desktop files.
Render the 16 and 32 px squares directly in Chromium for `icons/16x16.png` and `icons/32x32.png`.
The folded ribbon is clear at both sizes on light and dark backgrounds, so the rain stays.

The older sheet and Python drawing are historical references.
