#!/usr/bin/env bash
# Build Octo.app for macOS Apple Silicon and package a checksummed release zip into dist/.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION="$(node -p 'require("./package.json").version')"
PLIST_VER="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' mac/Info.plist)"
if [[ "$VERSION" != "$PLIST_VER" ]]; then
  echo "Version mismatch: package.json=$VERSION vs mac/Info.plist=$PLIST_VER" >&2
  exit 1
fi
bash mac/build.sh
APP_VER="$(node -p 'require("./Octo.app/Contents/Resources/package.json").version')"
if [[ "$APP_VER" != "$VERSION" ]]; then
  echo "Built app version mismatch: $APP_VER vs $VERSION" >&2
  exit 1
fi
mkdir -p dist
ASSET="dist/Octo-$VERSION-macos-arm64.zip"
rm -f "$ASSET" "$ASSET.sha256"
ditto -c -k --sequesterRsrc --keepParent Octo.app "$ASSET"
(cd dist && shasum -a 256 "$(basename "$ASSET")" > "$(basename "$ASSET").sha256" && shasum -a 256 -c "$(basename "$ASSET").sha256")
echo "Packaged $ASSET ($(wc -c < "$ASSET" | tr -d ' ') bytes)"
