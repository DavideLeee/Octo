#!/usr/bin/env bash
# Build Octo.app with bundled Node.js v22 LTS runtime, plus a drag-to-Applications .dmg and .zip in dist/.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION="$(node -p 'require("./package.json").version')"
PLIST_VER="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' mac/Info.plist)"
if [[ "$VERSION" != "$PLIST_VER" ]]; then
  echo "Version mismatch: package.json=$VERSION vs mac/Info.plist=$PLIST_VER" >&2
  exit 1
fi

NODE_VER="v22.24.0"
NODE_TGZ="node-${NODE_VER}-darwin-arm64.tar.gz"
NODE_SHA="3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b"
mkdir -p .cache
NODE_BIN=".cache/node-${NODE_VER}-darwin-arm64/bin/node"
if [[ ! -x "$NODE_BIN" ]]; then
  echo "Fetching official Node.js ${NODE_VER} (darwin-arm64)..."
  curl -fsSL "https://nodejs.org/dist/${NODE_VER}/${NODE_TGZ}" -o ".cache/${NODE_TGZ}"
  echo "${NODE_SHA}  .cache/${NODE_TGZ}" | shasum -a 256 -c -
  tar -xzf ".cache/${NODE_TGZ}" -C .cache "node-${NODE_VER}-darwin-arm64/bin/node"
fi

OCTO_MAC_NODE="$PWD/$NODE_BIN" bash mac/build.sh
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

STAGE="$(mktemp -d "${TMPDIR:-/tmp}/octo-dmg.XXXXXXXX")"
MOUNT_DIR="$STAGE/mnt"
RW_DMG="$STAGE/Octo-rw.dmg"
DMG_ASSET="dist/Octo-$VERSION-macos-arm64.dmg"
cleanup() {
  if [[ -d "$MOUNT_DIR" ]]; then hdiutil detach "$MOUNT_DIR" -force >/dev/null 2>&1 || true; fi
  rm -rf "$STAGE"
}
trap cleanup EXIT

mkdir -p "$STAGE/root" "$MOUNT_DIR"
export COPYFILE_DISABLE=1
ditto --norsrc Octo.app "$STAGE/root/Octo.app"
xattr -cr "$STAGE/root/Octo.app"
find "$STAGE/root/Octo.app" -name '._*' -delete
codesign --verify --deep --strict "$STAGE/root/Octo.app"
ln -s /Applications "$STAGE/root/Applications"

rm -f "$DMG_ASSET" "$DMG_ASSET.sha256"
if [[ "${OCTO_DMG_UNMOUNTED:-0}" = 1 ]]; then
  # Headless packaging without Finder or a virtual disk device.
  hdiutil makehybrid -hfs -hfs-volume-name Octo -o "$STAGE/Octo-rw" "$STAGE/root" >/dev/null
else
hdiutil create -srcfolder "$STAGE/root" -volname "Octo" -fs HFS+ -fsargs "-c c=64,a=16,e=16" -format UDRW "$RW_DMG" >/dev/null
hdiutil attach -readwrite -noverify -noautoopen -mountpoint "$MOUNT_DIR" "$RW_DMG" >/dev/null

# Best-effort Finder window icon layout (falls back cleanly in headless sessions).
osascript >/dev/null 2>&1 <<'OSA' || true
tell application "Finder"
  tell disk "Octo"
    open
    set current view of container window to icon view
    set toolbar visible of container window to false
    set statusbar visible of container window to false
    set the bounds of container window to {240, 180, 780, 520}
    set opts to the icon view options of container window
    set arrangement of opts to not arranged
    set icon size of opts to 96
    set position of item "Octo.app" of container window to {155, 165}
    set position of item "Applications" of container window to {385, 165}
    close
    open
    update without registering applications
    delay 1
    close
  end tell
end tell
OSA

sync
hdiutil detach "$MOUNT_DIR" >/dev/null
fi
hdiutil convert "$RW_DMG" -format UDZO -imagekey zlib-level=9 -o "$DMG_ASSET" >/dev/null
hdiutil verify "$DMG_ASSET" >/dev/null
(cd dist && shasum -a 256 "$(basename "$DMG_ASSET")" > "$(basename "$DMG_ASSET").sha256" && shasum -a 256 -c "$(basename "$DMG_ASSET").sha256")
echo "Packaged $DMG_ASSET ($(wc -c < "$DMG_ASSET" | tr -d ' ') bytes)"
