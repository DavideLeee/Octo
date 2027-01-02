#!/bin/bash
# Publish a reviewed source snapshot and macOS release to the existing official repo.
set -euo pipefail
export GH_PAGER=cat GIT_PAGER=cat
cd "$(dirname "$0")/.."
ROOT="$PWD"
VERSION="$(node -p 'require("./package.json").version')"
PLIST_VER="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' mac/Info.plist)"
test "$VERSION" = "$PLIST_VER" || { echo "Version mismatch: package.json=$VERSION vs mac/Info.plist=$PLIST_VER"; exit 1; }
REPO="DavideLeee/Octo"
ASSET="$ROOT/dist/Octo-$VERSION-macos-arm64.zip"
DMG_ASSET="$ROOT/dist/Octo-$VERSION-macos-arm64.dmg"
WIN_ASSET="$ROOT/dist/Octo-$VERSION-windows.zip"
test -f "$ASSET" && test -f "$ASSET.sha256" || { echo "Missing macOS release asset or checksum: $ASSET"; exit 1; }
test -f "$DMG_ASSET" && test -f "$DMG_ASSET.sha256" || { echo "Missing macOS DMG or checksum: $DMG_ASSET"; exit 1; }
test -f "$WIN_ASSET" && test -f "$WIN_ASSET.sha256" || { echo "Missing Windows release asset or checksum: $WIN_ASSET"; exit 1; }
(cd "$(dirname "$ASSET")"; shasum -a 256 -c "$(basename "$ASSET").sha256"; shasum -a 256 -c "$(basename "$DMG_ASSET").sha256"; shasum -a 256 -c "$(basename "$WIN_ASSET").sha256")
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
python3 scripts/release-audit.py "$STAGE/source"
if [[ "${1:-}" == "--check" ]]; then echo "Source and package preflight: OK (v$VERSION)"; exit 0; fi
test "$(gh api user --jq .login)" = "DavideLeee" || { echo "Wrong GitHub account"; exit 1; }
# Never force push or replace an existing release. Require main tip to match the latest
# published semver tag (or an identical audited snapshot on retry).
if gh repo view "$REPO" --json nameWithOwner,visibility,defaultBranchRef > "$STAGE/repo.json"; then
  node -e 'const r=require(process.argv[1]);if(r.nameWithOwner.toLowerCase()!=="davideleee/octo"||r.visibility!=="PUBLIC"||r.defaultBranchRef.name!=="main")process.exit(1)' "$STAGE/repo.json"
  if gh release view "v$VERSION" --repo "$REPO" >/dev/null 2>&1; then echo "Release v$VERSION already exists; not overwriting."; exit 1; fi
  gh repo clone "$REPO" "$STAGE/repo" -- --branch main --single-branch
  cd "$STAGE/repo"
  git fetch --tags --quiet
  # Preserve project history; reject unrelated remote files not covered by the audited snapshot.
  python3 - "$STAGE/source" <<'PY'
from pathlib import Path
import subprocess, sys, shutil
source = Path(sys.argv[1])
tracked = subprocess.check_output(["git","ls-files","-z"]).decode().strip("\0").split("\0")
for name in tracked:
    if name and not (source/name).is_file():
        raise SystemExit("Remote file not covered by the audited source snapshot; inspect manually: "+name)
for f in source.rglob("*"):
    if f.is_file():
        rel=f.relative_to(source)
        dst=Path(rel)
        if dst.is_symlink() or any(parent.is_symlink() for parent in dst.parents):
            raise SystemExit("Unexpected symbolic link in repository")
        dst.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(f,dst)
PY
  git add -- .
  if ! git diff --cached --quiet; then
    latest_tag="$(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' --sort=-v:refname | head -n 1)"
    test -n "$latest_tag" || { echo "Could not locate previous release tag on remote."; exit 1; }
    previous="$(git rev-parse "${latest_tag}^{commit}")"
    git merge-base --is-ancestor "$previous" HEAD || { echo "Remote main is missing tag $latest_tag. Inspect before publishing."; exit 1; }
    echo "Base release verified: $latest_tag ($previous)"
    git diff --cached --stat
    git -c user.name=DavideLeee -c user.email=DavideLeee@users.noreply.github.com commit -m "Octo v$VERSION"
    git push origin HEAD:main
  else
    echo "Remote main already matches the audited source."
  fi
else
  echo "Could not confirm the existing repository. Stop; do not create or overwrite another repository."
  exit 1
fi
target="$(git rev-parse HEAD)"
read -r -d '' NOTES <<'EOF' || true
### Octo v$VERSION

One Creator. Thousandfold Output. — Website & docs: https://octodesk.cn · Mobile: https://auth.octodesk.cn/mobile

#### What's new
- **Fixed Windows Startup Hang**: The browser-hosted Windows app could sit on the startup splash forever. Requests to the local backend now time out with a clear message instead of hanging, and a new independent safety net clears the splash and tells you to reopen Octo if the app bundle fails to load or throws. Previously nothing covered this path, so a broken Windows build could pass every automated test.
- **Octopus Icon on Windows**: The Windows window and taskbar now show the Octo octopus instead of the browser's default globe (the app previously declared no icon and served no favicon).
- **Automatic Update Notifications**: Octo now checks GitHub in the background (every 6 hours, plus whenever you return to the app) and shows a quiet card in the bottom-right corner when a new release is available. One click downloads, SHA256-verifies and installs it, then restarts automatically.
  - Never a modal — it never interrupts your work.
  - If any project is running, the card warns you and asks before updating.
  - "稍后 / Later" dismisses that version only; a newer release will notify you again.
  - A new "自动检查新版本" switch under 设置 → 通用 lets you turn the background checks off.
- **Anonymous Website Analytics**: octodesk.cn now counts page views and download-button clicks through a cookieless, first-party endpoint. No cookies, no IP, no User-Agent and no identifiers are stored.
- **Opt-in Anonymous Usage Stats**: A new "匿名使用统计" switch under 设置 → 运行与资源 (off by default). When enabled, Octo sends one daily "opened" ping containing only a random install id, version and OS type — never project content, files, email or any personal data.

#### Downloads
- **macOS (Apple Silicon)**: `Octo-$VERSION-macos-arm64.dmg` — open it and drag Octo into Applications. Builds are not notarized yet: on first launch choose **Done**, then **System Settings → Privacy & Security → Open Anyway**.
- **Windows 10 / 11**: `Octo-$VERSION-windows-setup.exe` — guided installer (attached by CI shortly after release).
- **Mobile (iOS / Android)**: open https://auth.octodesk.cn/mobile and add it to your Home Screen.

Existing projects and local harness settings are preserved.
EOF
NOTES="${NOTES//\$VERSION/$VERSION}"
gh release create "v$VERSION" "$DMG_ASSET" "$DMG_ASSET.sha256" "$ASSET" "$ASSET.sha256" "$WIN_ASSET" "$WIN_ASSET.sha256" --repo "$REPO" --target "$target" \
  --title "Octo v$VERSION for macOS & Windows" \
  --notes "$NOTES"
