#!/bin/bash
# Run on a network-enabled Mac with an authenticated GitHub CLI.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
VERSION="$(node -p 'require("./package.json").version')"
REPO="DavideLeee/Octo"
ASSET="$ROOT/dist/Octo-$VERSION-macos-arm64.zip"
test -f "$ASSET" && test -f "$ASSET.sha256"
(cd "$(dirname "$ASSET")"; shasum -a 256 -c "$(basename "$ASSET").sha256")
gh auth status --hostname github.com
test "$(gh api user --jq .login)" = "DavideLeee" || { echo "Wrong GitHub account"; exit 1; }
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
python3 scripts/release-audit.py "$STAGE/source"
cd "$STAGE/source"
git init -b main
git add -- .
git diff --cached --stat
git -c user.name=DavideLeee -c user.email=DavideLeee@users.noreply.github.com commit -m "Octo v$VERSION"
# Do not overwrite any existing repository. If it already exists, stop for inspection.
gh repo create "$REPO" --public --source=. --remote=origin --push
gh release create "v$VERSION" "$ASSET" "$ASSET.sha256" --repo "$REPO" --target main --title "Octo v$VERSION for macOS (Apple Silicon)" --notes "Unzip and move Octo.app to Applications. Requires Node.js 22.18+ and locally installed Agents. Ad-hoc signed, not Apple notarized. Cloud account/relay service requires operator configuration."
