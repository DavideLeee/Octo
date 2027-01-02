#!/usr/bin/env bash
# Package Octo for Windows (cross-platform launcher + Edge/Chrome standalone window) into dist/.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION="$(node -p 'require("./package.json").version')"
STAGE="$(mktemp -d "${TMPDIR:-/tmp}/octo-win.XXXXXXXX")"
trap 'rm -rf "$STAGE"' EXIT
PKG="$STAGE/Octo-$VERSION-windows"
mkdir -p "$PKG/src" "$PKG/web" "$PKG/windows"
cp package.json README.md "$PKG/"
cp src/*.mjs "$PKG/src/"
cp web/*.html web/*.js web/*.css web/*.svg "$PKG/web/"
cp windows/launch.mjs windows/README.md "$PKG/windows/"
cp windows/Octo.cmd windows/Octo.vbs "$PKG/"
mkdir -p dist
ASSET="dist/Octo-$VERSION-windows.zip"
rm -f "$ASSET" "$ASSET.sha256"
(cd "$STAGE" && zip -qr - "Octo-$VERSION-windows") > "$ASSET"
(cd dist && shasum -a 256 "$(basename "$ASSET")" > "$(basename "$ASSET").sha256" && shasum -a 256 -c "$(basename "$ASSET").sha256")
echo "Packaged $ASSET ($(wc -c < "$ASSET" | tr -d ' ') bytes)"
