# Mockrain brand

- `mockrain-logo-sheet.png`: the logo sheet from the Studio 2 design (eight colourways). The app uses the indigo mark,
  top left.
- `mockrain-icon-1024.png`: the app icon, a 1024 px redraw of that mark. `app/src-tauri/app-icon.png` is the same file,
  and `app/src-tauri/icons/` holds the sizes made from it with `yarn workspace @rn-tempo/local-backend-app tauri icon`.
- `draw-icon.py`: draws the icon with Python and Pillow, so it can be adjusted and drawn again.

Swap in a vector original of the mark when there is one; the redraw follows the sheet by eye.
