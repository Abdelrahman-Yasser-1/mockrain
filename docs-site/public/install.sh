#!/bin/sh
# Installs the Mockrain app on a Mac, or updates it:
#   curl -fsSL https://mockrain-docs.vercel.app/install.sh | sh
#
# It downloads the release from GitHub, compares its SHA-256 sum, and puts the app in your applications. macOS warns about
# an unsigned app only when a browser or Homebrew marks the file as downloaded, and curl does not.
# MOCKRAIN_DIR=<folder> installs it somewhere else. Your backends in ~/.mockrain are never touched.
set -eu

VERSION='1.0.0-beta.1'
RELEASE="https://github.com/Abdelrahman-Yasser-1/mockrain/releases/download/v$VERSION"

say() { printf '%s\n' "$*"; }
fail() {
  printf 'Mockrain was not installed: %s\n' "$*" >&2
  exit 1
}

# In a function, so a download of this script that stops halfway runs nothing.
main() {
  [ "$(uname -s)" = Darwin ] || fail 'this command is for a Mac. For other systems, see https://mockrain-docs.vercel.app/#download'

  # A terminal can run as Intel on Apple silicon, so this asks for the processor itself.
  if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ]; then kind=aarch64; else kind=x64; fi
  file="Mockrain_${VERSION}_$kind.dmg"

  folder=${MOCKRAIN_DIR:-/Applications}
  if [ -z "${MOCKRAIN_DIR:-}" ] && [ ! -w "$folder" ]; then folder="$HOME/Applications"; fi
  mkdir -p "$folder"
  app="$folder/Mockrain.app"
  if pgrep -f "^$app/Contents/MacOS/" > /dev/null; then fail 'it is running. Quit Mockrain and try again.'; fi

  work=$(mktemp -d)
  trap 'hdiutil detach -quiet "$work/disk" 2> /dev/null || true; rm -rf "$work"' EXIT
  trap 'exit 1' INT TERM

  say "Downloading Mockrain $VERSION"
  curl -fL --progress-bar -o "$work/$file" "$RELEASE/$file" || fail 'the download stopped.'
  curl -fsSL -o "$work/sums" "$RELEASE/SHA256SUMS.txt" || fail 'the list of sums did not arrive.'
  grep -F "  $file" "$work/sums" > "$work/sum" || fail 'the release has no sum for this file.'
  (cd "$work" && shasum -a 256 --check --status sum) || fail 'the file is not the one of the release.'

  hdiutil attach -nobrowse -readonly -quiet -mountpoint "$work/disk" "$work/$file" || fail 'the file does not open.'
  # The new app is copied in full before the old one goes.
  rm -rf "$app.new"
  ditto "$work/disk/Mockrain.app" "$app.new" || fail "it cannot write to $folder."
  rm -rf "$app"
  mv "$app.new" "$app"

  say "Mockrain $VERSION is in $folder. Open it like any other app, or type: open \"$app\""
}

main
