#!/usr/bin/env bash
# Build Octo.app with bundled Node.js v22 LTS runtime, plus a guided .pkg installer and .zip in dist/.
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

STAGE="$(mktemp -d "${TMPDIR:-/tmp}/octo-pkg.XXXXXXXX")"
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/scripts" "$STAGE/resources" "$STAGE/root"
cp mac/installer/postinstall "$STAGE/scripts/postinstall"
chmod 755 "$STAGE/scripts/postinstall"
cp mac/installer/welcome.html mac/installer/license.txt mac/installer/conclusion.html "$STAGE/resources/"
export COPYFILE_DISABLE=1
ditto --norsrc Octo.app "$STAGE/root/Octo.app"
xattr -cr "$STAGE/root/Octo.app"
find "$STAGE/root/Octo.app" -name '._*' -delete
codesign --verify --deep --strict "$STAGE/root/Octo.app"

pkgbuild \
  --root "$STAGE/root" \
  --install-location /Applications \
  --identifier local.octodesk.Octo \
  --version "$VERSION" \
  --scripts "$STAGE/scripts" \
  "$STAGE/OctoComponent.pkg" >/dev/null

cat > "$STAGE/distribution.xml" <<XML
<?xml version="1.0" encoding="utf-8"?>
<installer-gui-script minSpecVersion="2">
  <title>Octo ${VERSION}</title>
  <options customize="never" require-scripts="false" hostArchitectures="arm64"/>
  <domains enable_anywhere="false" enable_currentUserHome="false" enable_localSystem="true"/>
  <welcome file="welcome.html" mime-type="text/html"/>
  <license file="license.txt" mime-type="text/plain"/>
  <conclusion file="conclusion.html" mime-type="text/html"/>
  <choices-outline>
    <line choice="default">
      <line choice="local.octodesk.Octo"/>
    </line>
  </choices-outline>
  <choice id="default"/>
  <choice id="local.octodesk.Octo" visible="false">
    <pkg-ref id="local.octodesk.Octo"/>
  </choice>
  <pkg-ref id="local.octodesk.Octo" version="${VERSION}" onConclusion="none">OctoComponent.pkg</pkg-ref>
</installer-gui-script>
XML

PKG_ASSET="dist/Octo-$VERSION-macos-arm64.pkg"
rm -f "$PKG_ASSET" "$PKG_ASSET.sha256"
productbuild \
  --distribution "$STAGE/distribution.xml" \
  --resources "$STAGE/resources" \
  --package-path "$STAGE" \
  "$PKG_ASSET" >/dev/null

(cd dist && shasum -a 256 "$(basename "$PKG_ASSET")" > "$(basename "$PKG_ASSET").sha256" && shasum -a 256 -c "$(basename "$PKG_ASSET").sha256")
echo "Packaged $PKG_ASSET ($(wc -c < "$PKG_ASSET" | tr -d ' ') bytes)"
