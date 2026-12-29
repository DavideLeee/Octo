#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
APP=Octo.app/Contents
mkdir -p "$APP"/{MacOS,Helpers,Resources/src,Resources/web}
cp src/*.mjs "$APP/Resources/src/"
cp package.json "$APP/Resources/package.json"
cp web/* "$APP/Resources/web/"
node mac/bundle.mjs
swiftc -module-cache-path /tmp/octo-0.1-swift mac/ReadPDF.swift -o "$APP/Helpers/ReadPDF"
swiftc -module-cache-path /tmp/octo-0.1-swift mac/Control.swift -o "$APP/Helpers/Control"
codesign -f -s - "$APP/Helpers/Control"
cp mac/Info.plist "$APP/"
swiftc -module-cache-path /tmp/octo-0.1-swift mac/Octo.swift mac/Workspace.swift -o "$APP/MacOS/Octo"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir "$TMP/Octo.iconset"
swiftc -module-cache-path /tmp/octo-0.1-swift mac/Icon.swift -o "$TMP/icon"
"$TMP/icon" "$TMP/Octo.iconset"
node mac/icon.mjs "$TMP/Octo.iconset" "$APP/Resources/OctoMonochrome.icns"
rm -f "$APP/Resources/Octo.icns"
codesign -f -s - "$APP/Helpers/ReadPDF"
if [[ -n "${OCTO_MAC_NODE:-}" && -x "$OCTO_MAC_NODE" ]]; then
  cp "$OCTO_MAC_NODE" "$APP/Helpers/node"
  chmod +x "$APP/Helpers/node"
  codesign -f -s - "$APP/Helpers/node"
fi
codesign -f -s - Octo.app

# Notify Finder that the application bundle has changed.
touch Octo.app
